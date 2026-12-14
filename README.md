# 回転体を目で見る積分

回転体の体積(バウムクーヘン型・円板型)を3Dアニメーションで見る教材。

**公開ページ: https://hinata-344.github.io/integral-3d/**

## 使い方
1. `y =` に式、x の範囲を入力して「表示」
2. 「回転」「積み重ね」「1枚を見る」で見方を切り替え
3. 3D は指やマウスで回転・拡大

`index.html` 1ファイルで動作(ネット接続不要)。log は自然対数、角度はラジアン。

## ビルド
`cd src && npm install && sh build.sh`

3D描画: [three.js](https://threejs.org/) (MIT License)
