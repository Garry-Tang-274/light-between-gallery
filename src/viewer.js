import { gsap } from 'gsap';
import { fit, pan, zoomAt } from './zoom.js';

const $ = s => document.querySelector(s);
const pad = n => String(n).padStart(2, '0');
export const photoPath = p => '#/photo/' + p.id;

export function createViewer({ photos, category, alt, reduced, tick, toast, syncMotion, showArchive, onReturn }) {
  const dialog = $('#lightbox'), viewport = $('#image-viewport'), image = $('#lightbox-image');
  const strip = $('#filmstrip'), shareBox = $('.share-fallback'), zoomButton = $('#zoom');
  let list = [], index = 0, slideshow, ownFullscreen = false;
  const current = () => list[index];
  const fingers = new Map();
  let gesture, lastTap, box, pose;
  const center = { x: 0, y: 0 };

  function position(next, refresh = false) {
    pose = next;
    image.style.transform = 'translate3d(' + pose.x + 'px,' + pose.y + 'px,0) scale(' + pose.scale + ')';
    const enlarged = pose.scale > 1;
    if (!refresh && viewport.classList.contains('zoomed') === enlarged) return;
    viewport.classList.toggle('zoomed', enlarged);
    zoomButton.setAttribute('aria-pressed', String(enlarged));
    zoomButton.textContent = enlarged ? '⊖ 还原' : '⊕ 放大';
    const touch = matchMedia('(pointer:coarse)').matches;
    $('.lightbox-hint').textContent = enlarged
      ? '拖动查看细节 · 双击还原'
      : (list.length < 2 ? '' : touch ? '左右滑动切换 · ' : '← → 切换 · ') +
        (touch ? '双指缩放' : '双击放大 · Esc 返回');
  }
  function measure(refresh = false) {
    if (!dialog.open) return;
    const p = current();
    box = fit(viewport.clientWidth, viewport.clientHeight, p.width / p.height);
    image.style.width = box.width + 'px';
    image.style.height = box.height + 'px';
    position(pan(box, pose.scale, pose.x, pose.y), refresh);
  }
  new ResizeObserver(() => measure()).observe(viewport);

  function zoom(scale, focus = center) {
    stop();
    position(zoomAt(box, pose, scale, focus));
  }
  function toggleZoom(focus = center) {
    const native = image.naturalWidth / (devicePixelRatio * box.width);
    zoom(pose.scale > 1 ? 1 : Math.max(1.6, Math.min(3, native)), focus);
  }
  function point(event) {
    const r = viewport.getBoundingClientRect();
    return { x: event.clientX - r.left - r.width / 2, y: event.clientY - r.top - r.height / 2 };
  }
  function pair() {
    const [a, b] = fingers.values();
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
  }

  viewport.onpointerdown = e => {
    if (e.button !== 0 || fingers.size >= 2) return;
    const p = point(e);
    fingers.set(e.pointerId, p);
    viewport.setPointerCapture(e.pointerId);
    if (fingers.size === 2) {
      gesture.pinch = pair();
      lastTap = null;
      stop();
    } else {
      gesture = { start: p, origin: pose, time: performance.now() };
    }
  };
  viewport.onpointermove = e => {
    if (!fingers.has(e.pointerId)) return;
    const p = point(e);
    fingers.set(e.pointerId, p);
    if (fingers.size === 2) {
      const next = pair(), prev = gesture.pinch;
      position(zoomAt(box, pose, pose.scale * next.distance / prev.distance, prev, next));
      gesture.pinch = next;
    } else if (pose.scale > 1) {
      const { origin, start } = gesture;
      position(pan(box, pose.scale, origin.x + p.x - start.x, origin.y + p.y - start.y));
    }
  };
  function release(e) {
    if (!fingers.delete(e.pointerId)) return;
    if (fingers.size) {
      // After a pinch the remaining finger may pan, but cannot accidentally change photos.
      gesture.start = fingers.values().next().value;
      gesture.origin = pose;
      return;
    }
    if (gesture.pinch || e.type !== 'pointerup') return;
    const p = point(e), dx = p.x - gesture.start.x, dy = p.y - gesture.start.y;
    if (pose.scale === 1 && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      advance(dx > 0 ? -1 : 1);
      return;
    }
    const now = performance.now();
    if (Math.hypot(dx, dy) > 7 || now - gesture.time > 450) { lastTap = null; return; }
    if (lastTap && now - lastTap.time < 340 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 28) {
      lastTap = null;
      toggleZoom(p);
    } else lastTap = { ...p, time: now };
  }
  viewport.onpointerup = viewport.onpointercancel = viewport.onlostpointercapture = release;
  viewport.onwheel = e => {
    if (e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      position(pan(box, pose.scale, pose.x - (e.deltaX || e.deltaY), pose.y));
    } else {
      const change = Math.max(-140, Math.min(140, e.deltaY * (e.deltaMode ? 20 : 1)));
      zoom(pose.scale * Math.exp(-change * .003), point(e));
    }
  };
  zoomButton.onclick = () => toggleZoom();

  function buildStrip() {
    strip.replaceChildren();
    for (const p of list) {
      const button = document.createElement('button');
      button.dataset.id = p.id;
      button.setAttribute('aria-label', '查看 ' + p.id.toUpperCase() + '，' + alt(p));
      const thumb = new Image();
      thumb.src = p.space;
      thumb.alt = '';
      thumb.loading = 'lazy';
      button.append(thumb);
      strip.append(button);
    }
    for (const b of [strip, $('#slideshow'), $('#prev-photo'), $('#next-photo')]) b.hidden = list.length < 2;
  }
  function syncStrip() {
    for (const [i, button] of [...strip.children].entries()) {
      button.setAttribute('aria-current', String(i === index));
      button.tabIndex = i === index ? 0 : -1;
    }
    const frame = strip.children[index];
    if (strip.contains(document.activeElement)) frame.focus({ preventScroll: true });
    strip.scrollTo({ left: frame.offsetLeft - strip.offsetLeft + (frame.offsetWidth - strip.clientWidth) / 2,
      behavior: reduced.matches ? 'instant' : 'smooth' });
  }
  function loadPhoto(retry = false) {
    const p = current();
    $('#image-error').hidden = true;
    image.style.opacity = '0';
    image.alt = alt(p);
    image.onload = () => {
      image.style.opacity = '1';
      if (list.length > 1 && !navigator.connection?.saveData) {
        const next = new Image();
        next.fetchPriority = 'low';
        next.src = list[(index + 1) % list.length].src;
      }
    };
    image.onerror = () => {
      stop();
      $('#image-error').hidden = false;
    };
    image.src = p.src + (retry ? '?retry=' + Date.now() : '');
  }
  function render() {
    const p = current();
    fingers.clear();
    lastTap = null;
    pose = { scale: 1, x: 0, y: 0 };
    shareBox.hidden = true;
    $('.viewer-toast').classList.remove('visible');
    measure(true);
    loadPhoto();
    $('#lightbox-category').textContent = category(p.category).name + ' · ' + p.id.toUpperCase();
    $('#lightbox-counter').textContent = pad(index + 1) + ' / ' + pad(list.length);
    const metadata = [p.date, p.camera, p.width + ' × ' + p.height + ' 原片尺寸', p.filename].filter(Boolean);
    $('#photo-meta').textContent = metadata.join('　·　');
    syncStrip();
  }
  function advance(by, manual = true) {
    if (!by || list.length < 2) return;
    if (manual) stop();
    index = (index + by + list.length) % list.length;
    render();
    history.replaceState(history.state, '', photoPath(current()));
    tick();
  }
  function stop() {
    if (!slideshow) return;
    clearInterval(slideshow);
    slideshow = null;
    $('#slideshow').setAttribute('aria-pressed', 'false');
    $('#slideshow').textContent = '▶ 自动播放';
  }
  $('#slideshow').onclick = () => {
    if (slideshow) { stop(); return; }
    zoom(1);
    shareBox.hidden = true;
    $('#slideshow').setAttribute('aria-pressed', 'true');
    $('#slideshow').textContent = 'Ⅱ 暂停播放';
    slideshow = setInterval(() => advance(1, false), 5000);
    tick();
  };
  $('#prev-photo').onclick = () => advance(-1);
  $('#next-photo').onclick = () => advance(1);
  strip.onclick = e => {
    const button = e.target.closest('button');
    if (button) advance([...strip.children].indexOf(button) - index);
  };
  $('#retry-image').onclick = () => loadPhoto(true);
  $('#fullscreen').hidden = !document.fullscreenEnabled;
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) ownFullscreen = false;
    $('#fullscreen').textContent = document.fullscreenElement ? '⛶ 退出全屏' : '⛶ 全屏';
  });
  $('#fullscreen').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else { await document.documentElement.requestFullscreen(); ownFullscreen = true; }
    } catch { toast('当前浏览器无法全屏显示'); }
  };

  $('#share').onclick = async () => {
    stop();
    const p = current();
    const url = location.origin + location.pathname + photoPath(p);
    try {
      await navigator.clipboard.writeText(url);
      if (dialog.open && current() === p) toast('已复制照片链接');
    } catch {
      if (!dialog.open || current() !== p) return;
      shareBox.hidden = false;
      const field = $('#photo-link');
      field.value = url;
      field.select();
    }
  };
  function closeShare() {
    shareBox.hidden = true;
    $('#share').focus();
  }
  $('.share-fallback button').onclick = closeShare;
  dialog.onkeydown = e => {
    if (e.target.matches('input') || e.metaKey || e.altKey || e.ctrlKey) return;
    const keys = {
      ArrowLeft: () => advance(-1), ArrowRight: () => advance(1),
      Home: () => advance(-index), End: () => advance(list.length - index - 1),
      '+': () => zoom(pose.scale + .5), '=': () => zoom(pose.scale + .5),
      '-': () => zoom(pose.scale - .5), '0': () => zoom(1),
    };
    if (Object.hasOwn(keys, e.key)) { e.preventDefault(); keys[e.key](); }
  };

  // One history entry per visit to the viewer, not one per frame in the slideshow.
  function open(id, items, direct = false) {
    list = items.some(p => p.id === id) ? items : photos;
    index = list.findIndex(p => p.id === id);
    if (index < 0) return;
    if (!direct) history.pushState({ lightBetweenPhoto: true }, '', photoPath(current()));
    buildStrip();
    if (!dialog.open) {
      dialog.showModal();
      if (!reduced.matches) gsap.fromTo(dialog, { opacity: 0 }, { opacity: 1, duration: .3, overwrite: true });
    }
    syncMotion();
    render();
    if (!direct) tick(true);
  }
  function dismiss() {
    if (!dialog.open) return;
    stop();
    fingers.clear();
    if (ownFullscreen && document.fullscreenElement) document.exitFullscreen().catch(() => {});
    dialog.close();
    syncMotion();
    onReturn(current());
    tick();
  }
  function close() {
    if (history.state?.lightBetweenPhoto) history.back();
    else {
      history.replaceState(null, '', location.pathname + location.search);
      dismiss();
    }
  }
  $('#close-lightbox').onclick = close;
  dialog.oncancel = e => {
    e.preventDefault();
    if (!shareBox.hidden) closeShare();
    else close();
  };
  function route(initial = false) {
    if (!location.hash.startsWith('#/photo/')) { dismiss(); return; }
    const id = location.hash.slice('#/photo/'.length).toLowerCase();
    const p = photos.find(item => item.id.toLowerCase() === id);
    stop();
    if (initial || !p) showArchive();
    if (!p) {
      dismiss();
      history.replaceState(null, '', location.pathname + location.search);
      toast('这张照片不在当前展览中');
      return;
    }
    open(p.id, history.state?.lightBetweenPhoto ? list : photos, true);
  }
  addEventListener('popstate', () => route());
  return { open, route, stop };
}
