# 小钱袋 · 只读开销仪表盘

这是一个只读的本地开销仪表盘示例。后端读取兼容 CSV 格式的 `expenses.csv` 和 `transactions.csv`，前端展示分类、日节奏、最近记录和非消费资金流。

项目默认只监听 `127.0.0.1`，不会主动上传账本内容，也不包含任何真实账单、账号、主机名或个人路径。请在公开部署前自行确认网络访问控制。

## 本机运行

要求 Python 3.10+；仪表盘和导账脚本只使用 Python 标准库，不需要 `pip install`。导账功能依赖一个已有的 DSH 账本目录（或兼容同样 CSV 结构的账本）。

```bash
cd spend-dashboard
LEDGER_BOOK=me python3 server.py --host 127.0.0.1 --port 8767
```

打开 `http://127.0.0.1:8767`。

## 长期运行

```bash
mkdir -p ~/.config/systemd/user
cp spend-dashboard.service.example ~/.config/systemd/user/spend-dashboard.service
systemctl --user daemon-reload
systemctl --user enable --now spend-dashboard.service
```

## 数据边界

- 只读账本，不允许通过网页写账；
- `expenses.csv` 只用于消费总览；
- `transactions.csv` 中的 transfer、loan_out、loan_repay、debt_repay、refund 等单独展示，不混入消费总额；
- 没有账单时显示空状态，不伪造真实金额；
- 后端不返回账本路径；前端不会显示银行卡号、账号或凭据。

## 数据格式

后端会读取 `DSH_LEDGER_ROOT/books/$LEDGER_BOOK/expenses.csv` 与 `transactions.csv`。也可以通过 `DSH_LEDGER_ROOT` 指定一个兼容的账本根目录。没有账单时，页面显示空状态；`?demo=1` 只使用代码内的虚构演示数据。

## 安全边界

这是个人本地工具，不是多用户服务：没有登录、鉴权、写入接口或 CSRF 防护。不要把它直接暴露到公网；如需远程访问，请使用带身份认证的反向代理或私有网络，并自行审查日志与账本权限。

## 邮箱自动导账与使用说明

导账脚本、配置模板和使用说明位于 [`import/`](import/) 目录：

- [邮箱自动导账说明](import/邮箱自动导账说明.md)
- [账单导入使用说明](import/账单导入使用说明.md)

邮箱账号通过 `LEDGER_MAIL_USER` 设置，密码/授权码只从本机环境变量读取；仓库不包含任何真实账号、密码、账单或导入状态。


本项目采用 MIT License，详见 `LICENSE`。如果这个项目对你有帮助，欢迎在 GitHub 点个 Star 🌟。
