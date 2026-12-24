# A 股 ETF 风格轮动工作台

个人 A 股收盘观察工具：用指数对照看市场风格，不输出交易指令，不承诺收益。

> An A-share ETF close & style-rotation workbench. It compares index relative
> strength after the close to characterize market style. Observation only —
> not a trading signal.

## 功能

- **总览**：先给结论——市场环境判断（偏进攻/偏防御/分化/证据不足）、沪深成交额、核心指标矩阵与判断依据
- **轮动**：分层拆解股债、股票风格（小盘/大盘、成长/红利，科创/大盘与银行/创业板作辅助观察）、行业与概念扩散
- **温度计**：指数比值在过去 250 个交易日的历史分位（0 防御—100 进攻），含 120 日走势与 5/20/60 日相对变化
- **收盘存档**：带完整性校验的快照存档层（schema 见 `drizzle/`），含修订与恢复校验逻辑
- 数据源为公开行情接口（腾讯财经日线、中证指数公司板块数据），可能延迟；在线数据不可用时接口返回错误，不展示伪造或过期快照

## 技术栈

- 原生 JavaScript（ESM），无前端框架，页面由 `src/page.html` + `src/ui.js` 组成
- 计算内核 `src/core.js`，交易日历 `src/calendar.mjs`，存档层 `src/archive.mjs`
- 构建产物为单个 Worker 风格的 `worker/index.js`（`src/build.mjs` 打包源码）
- 存档 schema 为 SQLite/D1 兼容 SQL（`drizzle/0001_archive.sql`，仅 schema，无数据）

## 本地运行与测试

需要 Node.js（建议 22+，测试用到 `node:sqlite`）。

```bash
npm run build      # 生成 worker/index.js
npm run validate   # 校验产物为合法 ESM 且导出 default.fetch
npm test           # 构建 + 全部检查：快照/路由、UI、存档、轮动
```

也可以单独跑某个检查，例如 `node src/check-rotation.mjs`（需先 `npm run build`）。

## 说明与边界

- 指数价格不含实际 ETF 成交摩擦；历史分位仅作对照，不参与环境判断
- 仓库不含任何历史行情快照；测试使用 `src/fixture.mjs` 生成的确定性合成序列（明确标注，非真实行情），仅用于验证计算与界面逻辑
- 本项目为个人研究工具，行情信息不等于交易信号

## License

MIT
