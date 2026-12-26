# 光隙 · Light Between

**[看三幅选片 / Three photographs](https://garry-tang-274.github.io/light-between-gallery/)**　·　[完整摄影展 / Full exhibition](https://light-between-photo-atelier.garrytang.chatgpt.site/)　·　摄影与开发：唐直 / Zhi Tang

从江对岸看[杭州的天际线](https://garry-tang-274.github.io/light-between-gallery/#/photo/p002)，走近[戴斗笠的人和身边的鸬鹚](https://garry-tang-274.github.io/light-between-gallery/#/photo/p001)，再从空中俯瞰[公路旁的白车](https://garry-tang-274.github.io/light-between-gallery/#/photo/p005)。这里收了《光隙》的三张照片，点开就能看整幅。第一张很宽，放大后可以沿着江岸慢慢看。

This edition of *Light Between* includes three photographs. Open a frame to see the whole print, then pinch or double-click to zoom in. Drag along the skyline or copy a link to that photograph.

![光隙序厅，杭州全景、人与鸬鹚和公路三幅照片悬在深色展场中](media/preview.png)

## 怎么看

- **漫游展厅**：拖动、滚轮、左右方向键或底部滑杆都能换片。切到「影像星图」可以旋转、缩放，直接选一张看。
- **作品光桌**：按主题筛选，输入编号、公开文件名或中英文主题搜索。试试 `P002` 或 `城市几何`。设备不支持 WebGL 2 时会直接打开光桌。
- **大图**：双击放大或还原，也可以用滚轮或双指缩放。放大后拖动画面看细节，还原后左右滑动换片。键盘用 ← → 换片，`+` / `-` 缩放，`0` 还原，Esc 返回。
- **分享**：点「复制链接」即可分享当前照片。链接只在展厅地址后加照片编号（如 `#/photo/p002`），不带搜索条件。浏览器不允许自动复制时，选中的链接可以直接按 Ctrl+C 复制，手机上长按复制。

音效默认关闭，没有背景音乐。界面会跟随系统的减少动态效果设置。

## 本地运行 / Run locally

使用 Node.js 20.19+ 或 22.12+，在项目目录运行：

```sh
npm ci
npm run dev
```

打开终端显示的网址。三张演示照片已随仓库提供，无须下载原图。三维场景使用 Three.js，转场使用 GSAP，Vite 负责构建。

The three demo photographs are included. The gallery runs without a backend, analytics or a connection to a photo service. Build with `npm run build` and serve `docs/` on any static host. For GitHub Pages, choose the `main` branch and `/docs`.

## 换成自己的照片 / Curate a set

将 [示例清单](tools/curation.example.json) 复制为 `tools/curation.json`。原图放在仓库外，或放在 Git 忽略的 `work/`。相对路径以项目根目录为起点。下面是一份只展出一张照片的清单：

```json
[
  {
    "id": "river_7",
    "category": "night",
    "source": "work/river.jpg",
    "include": true,
    "status": "finished",
    "featured": true,
    "alt": "河岸的灯光映在水面上。"
  }
]
```

- 只有同时标为 `"include": true` 和 `"status": "finished"` 的照片会进入展览。沿用旧清单时，先给选中的成片补上 `status`。
- 编号以英文字母或数字开头，可含下划线和短横线，最长 64 个字符，忽略大小写后须唯一。主题可选 `wild`、`street`、`city`、`night`、`nature`。
- 清单顺序就是浏览顺序。序厅优先显示 `featured` 的作品，不依赖示例编号。「关于」页优先使用第一张竖幅。复用时请在 [index.html](index.html) 中替换署名、展厅地址和三处 `full-show` 链接；没有其他展览时，删去这三个链接即可。
- `alt` 是给读屏软件的画面描述。照片不自动起名。公开文件名默认是编号加 `.webp`；如需显示其他文件名、日期或相机型号，可填写 `filename`、`date`（YYYY-MM-DD）或 `camera`。

安装 Python 3.10+ 和 Pillow 后生成展示副本。HEIC/HEIF 另需 `pillow-heif`，部分 RAW 格式另需 `rawpy`。

```sh
python -m pip install "Pillow>=9.1"
python tools/prepare_photos.py
npm run build
npm run preview
```

每次预处理都会重做三种尺寸的 WebP，最长边分别不超过 360、720、2560 像素。同一编号可以换图。原图不会被覆盖，原文件名、选片笔记和 EXIF/GPS 不会自动写入展览。

**公开前检查两处**：`docs/` 只打包当前清单列出的照片；`public/photos/` 仍可能留有旧副本。公开源码前请检查 `public/photos.json`、图片目录和待提交的文件。不要把原图或本地清单放进公开目录。

Copy the example to `tools/curation.json`, set the source paths, and mark each selected photograph with both `include: true` and `status: "finished"`. The script writes new WebP copies, not the originals. Only listed images go into the site build. Before publishing the source repository, check for earlier exports in `public/photos/` and update the credits and site URLs in `index.html`, including the three `full-show` links.

## 检查和重建 / Checks

```sh
npm test
python -m unittest discover -s tests -v
```

重新生成仓库中的三张演示照片时，才需要从[原公开作品集](tools/demo-sources.json)下载原图：

```sh
python tools/download_demo.py
python tools/prepare_photos.py --manifest tools/curation.example.json
npm run build
```

## 许可 / License

程序代码使用 [MIT License](LICENSE)。示例照片 © Zhi Tang，保留全部权利。复用展厅时请换成自己拍摄或有权展示的照片。依赖许可见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

The MIT license covers the original code only. The photographs are © Zhi Tang, all rights reserved.
