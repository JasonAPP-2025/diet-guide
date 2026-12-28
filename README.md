# 居民膳食指南 · 常见食物营养速查 PWA（v1.2）

原生静态 PWA（无构建工具），收录 367 种常见食物，分九大类：水果 45、五谷 21、蔬菜瓜果 30、零食 32（含奶酪/芝士细分）、饮料酒水 27、水产 77（含马友鱼）、中药 59、菌 33、肉 43。水果按春/夏/秋/冬及主要产季区分，水产在「季节 / 产季」列附淡水/海水水域标注。

## 运行
```bash
python serve.py 8766
# 浏览器打开 http://127.0.0.1:8766/
```
`serve.py` 对所有响应设置 `Cache-Control: no-store`，JS 返回 `text/javascript; charset=utf-8`，支持 `?v=` 版本参数。也可部署到任意静态托管（HTTPS 下可安装到主屏幕并离线使用）。

Windows 批处理：
- 双击 `启动测试服务.bat`：启动本地服务 http://127.0.0.1:8766/ 并打开浏览器
- 双击 `deploy.bat`：先跑 `tests/run_tests.mjs`，再调用共用部署脚本发布到 GitHub Pages（仓库名在批处理顶部 `REPO_NAME`，默认 `diet-guide`，地址 https://jasonapp-2025.github.io/diet-guide/ ）

## 功能
- 分类筛选（全部 / 水果 / 五谷 / 蔬菜瓜果 / 零食 / 饮料酒水 / 水产 / 中药 / 菌 / 肉）+ 季节筛选（全部季节 / 春 / 夏 / 秋 / 冬，四季食物在所有季节保留）。
- 全字段关键字筛选：覆盖 9 列全部文字（含水域「淡水」「海水」、中药「遵医嘱」、风险提示「米酵菌酸」「酒精」等），空格分隔多关键词按「同时包含」匹配，命中内容高亮；Esc 或「清空筛选」复位。
- 当前筛选结果导出 CSV（与页面展示共用同一数据函数）。
- 窄屏（≤820px）自动切换卡片视图；支持深色模式。
- PWA：manifest + 等待型 Service Worker 自动更新（回前台检查，点击「立即更新」才刷新），离线可用。

## 自测
```bash
node --import "file:///E:/chuxuan/me-test/ipa-pwa-居民膳食指南/tests/register.mjs" "E:/chuxuan/me-test/ipa-pwa-居民膳食指南/tests/run_tests.mjs"
```
数据口径、免责声明与版本约定见 `doc/需求与数据口径.md`，变更记录见 `doc/开发记录.md`。
