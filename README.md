

# 将网页转成可请求的API

一个能把网页动作转化为可调用 API 的工具

# 运行 chrome 扩展


``` 
cd  /web-hooker-chrome

pnpm i

pnpm run build
```

打开chrome 浏览器。输入： chrome://extensions/

启用  “开发模式”

点击 “加载未打包的扩展程序” ，选择 /web-hooker-chrome/dist 文件夹


# 运行服务

```
cd /web-hooker-server

pnpm i

node server.js

```



[演示]( https://www.bilibili.com/video/BV1ECUxBfEi8/?pop_share=1&vd_source=d5b28d31bf0713b1e64a887d37daeb4a)

[源码、部分文档]( https://blogs.xujingyichang.top/article/2b257d46-744e-80eb-b104-cd058c12cdbd)

# 本仓库为学习项目。
