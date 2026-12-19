# 光隙 · Light Between

**[走进展厅 / Open the exhibition](https://garry-tang-274.github.io/light-between-gallery/)**　·　摄影与开发：唐直 / Zhi Tang

从江对岸看杭州，走近一位戴斗笠的人，再从空中俯瞰一条公路。序厅里的三张照片可以直接点开。想看江面上那一长排灯光，打开第一张，放大后左右滚动就能看清细节。

Three photographs, three distances: a skyline across the river, a man beside a cormorant, and a road seen from above. Open a frame to see the whole photograph, or switch to the contact sheet to browse by subject.

![光隙序厅，杭州全景、人与鸬鹚和公路三幅照片悬在深色展场中](media/preview.png)

## 怎么看

- **漫游展厅**：拖动、滚轮、左右方向键或底部滑杆都能换片。切到「影像星图」可以旋转、缩放，直接选一张看。
- **作品光桌**：按主题筛选，输入编号、公开文件名或中英文主题搜索。试试 `P002` 或 `城市几何`。设备不支持 WebGL 2 时会直接打开光桌。
- **大图**：双击放大或还原，键盘按 Esc 返回。手机上左右滑动换片。音效默认关闭，没有背景音乐；界面会跟随系统的减少动态效果设置。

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
- 清单顺序就是浏览顺序。序厅优先显示 `featured` 的作品，不依赖示例编号。「关于」页优先使用第一张竖幅。复用时也请在 [index.html](index.html) 中替换署名和网站地址。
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

Copy the example to `tools/curation.json`, set the source paths, and mark each selected photograph with both `include: true` and `status: "finished"`. The script writes new WebP copies, not the originals. Only listed images go into the site build. Before publishing the source repository, also check for earlier exports in `public/photos/`.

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
