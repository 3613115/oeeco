# OEECO — Dual Identity & Platform Administration Specification

**Version:** 1.0\
**Date:** 2026-12-09\
**Status:** OWNER APPROVED PRODUCT BASELINE\
**Scope:** Player Account、Creator Studio、Admin Dashboard、认证、权限、投稿审核、公开创作者主页。

---

# 1. 核心产品决策

OEECO 使用统一账户体系，提供两种用户体验和一个平台管理系统。

### 1.1 统一账户

- 使用现有 Supabase Auth + Google 登录。
- 一个用户只有一个 OEECO 账户。
- 普通玩家可以随时成为创作者。
- 创作者同时拥有普通玩家权限。
- 不建立独立的 Creator Login。
- 不要求创作者重新注册 Google 账户。

### 1.2 创作者开放注册

任何已登录玩家均可：

1. 进入 Creator Studio。
2. 创建 Creator Profile。
3. 创建游戏草稿。
4. 提交游戏审核。
5. 管理自己的投稿。

不需要事先申请创作者资格，也不需要人工批准创作者身份。

### 1.3 游戏逐款审核

- 每款新游戏必须经过 Owner 审核。
- 审核通过后才能进入公共游戏库。
- 创作者不能自行批准或发布游戏。
- 每款游戏独立审核。
- 已经通过审核的游戏，不会因为创作者提交另一款游戏而受到影响。

### 1.4 创作者公开主页

- Creator Profile 创建后默认为非公开。
- 第一款游戏审核通过并正式发布后，开放公开创作者主页。
- 公开主页只展示已经发布的游戏。
- 不公开创作者邮箱、内部审核记录和私人资料。
- 如果创作者没有任何公开游戏，不开放公开主页。

### 1.5 管理权限

初期只有 Owner 拥有：

- 游戏审核权；
- 游戏发布权；
- 游戏隐藏和下架权；
- 创作者管理权；
- 平台管理后台访问权。

初期不设置 Reviewer 角色，不允许创作者自行获得管理员权限。

---

# 2. 身份与权限模型

## 2.1 身份定义

| 身份 | 说明 |
|---|---|
| Guest | 未登录访客 |
| Player | 普通登录用户，默认身份 |
| Creator | 在 Player 基础上创建创作者资料 |
| Owner | 平台最高管理权限 |

Creator 是 Player 的附加能力。

Owner 是受保护的管理权限，不属于普通用户可以自行申请或修改的身份。

## 2.2 权限矩阵

| 功能 | Guest | Player | Creator | Owner |
|---|---|---|---|---|
| 浏览游戏 | ✓ | ✓ | ✓ | ✓ |
| 游玩游戏 | ✓ | ✓ | ✓ | ✓ |
| 个人账户 | — | ✓ | ✓ | ✓ |
| 创建 Creator Profile | — | ✓ | 已拥有 | ✓ |
| 创建游戏草稿 | — | — | ✓ | ✓ |
| 提交游戏审核 | — | — | ✓ | ✓ |
| 管理自己的投稿 | — | — | ✓ | ✓ |
| 管理其他人的投稿 | — | — | — | ✓ |
| 批准游戏 | — | — | — | ✓ |
| 发布游戏 | — | — | — | ✓ |
| 管理全部游戏 | — | — | — | ✓ |
| 管理创作者 | — | — | — | ✓ |
| 访问 Admin Dashboard | — | — | — | ✓ |

---

# 3. 网站入口与导航

## 3.1 顶部导航

保留当前已经上线的导航结构：

- OEECO Logo
- Latest
- Most Played
- Search
- Account

Account 永远作为普通用户账户入口。

未登录用户点击 Account，进入 Google 登录流程。

已登录用户点击 Account，进入 My Account。

## 3.2 Footer 创作者入口

网站 Footer 增加独立的创作者区域：

**For Creators**

Have a great game? Share it with the world.

入口：

**Creator Studio**

行为：

- 未登录：Google 登录，完成后返回 Creator Studio。
- 已登录但没有 Creator Profile：进入创作者资料创建页面。
- 已有 Creator Profile：直接进入 Creator Studio。

不在顶部主导航增加第二个登录按钮。

## 3.3 统一认证

所有身份共用现有 Supabase Auth。

登录、登出和 OAuth Callback 共用同一套机制。

登录成功后根据原始访问意图返回：

- `/account`
- `/creator`
- `/admin`

最终是否允许进入目标页面，由服务端权限验证决定，不能只依靠前端跳转。

---

# 4. Player Account

**路由：`/account`**

普通玩家账户中心。

## 4.1 页面结构

### Profile

- Display Name
- Avatar
- Username（如现有账户体系支持）
- 基本账户信息

### Recently Played

展示最近真实游玩的游戏。

优先复用现有 Last Played 数据。

如果游客记录尚未同步至账户，应保留游客本地数据，不得伪造跨设备同步能力。

### My Favorites

收藏游戏。

作为后续功能，复用统一游戏 ID 和现有账户体系。

### Game Activity

个人游戏记录。

根据真实开局事件提供统计，不将页面访问量冒充游戏次数。

### Account Settings

- 修改公开显示名称；
- 修改头像；
- 账户设置；
- 退出登录。

### Creator Studio

提供明显但不喧宾夺主的入口：

Are you a game creator?

Enter Creator Studio →

## 4.2 V1 实施范围

优先完成：

- 普通用户登录状态；
- 玩家资料；
- 最近游玩记录展示；
- 账户设置；
- Creator Studio 入口。

收藏、成就和完整跨设备游戏记录可以逐步增加，不要求一次性全部实现。

---

# 5. Creator Studio

**路由：`/creator`**

创作者工作台。

现有创作者工作台应优先迁移和复用，不重新建设整套投稿系统。

## 5.1 创作者注册

已登录用户点击 Creator Studio 后：

如果不存在 Creator Profile，显示：

**Create Your Creator Profile**

需要的基本资料：

- Display Name
- Username
- Avatar
- Bio

Bio 沿用现有合理的字符限制。

邮箱默认私有。

提交后立即创建创作者资料，不需要 Owner 批准。

## 5.2 Creator Dashboard

首页展示：

- Creator Profile
- My Games
- Draft
- Pending
- In Review
- Needs Revision
- Published
- Rejected
- Hidden

保留现有 Creator Inbox 和 Submission Command Center 的有效功能。

所有统计数字必须来自真实数据库记录。

## 5.3 游戏投稿

创作者可以：

- 创建游戏草稿；
- 编辑自己的草稿；
- 上传游戏和必要素材；
- 填写游戏名称、简介和操作说明；
- 提交游戏审核；
- 查看审核结果；
- 根据反馈修改；
- 重新提交。

游戏必须符合 OEECO 的统一游戏接入和质量标准。

## 5.4 投稿状态

统一使用以下状态：

| 状态 | 含义 |
|---|---|
| Draft | 草稿 |
| Pending | 已提交，等待审核 |
| In Review | Owner 正在审核 |
| Needs Revision | 需要修改 |
| Rejected | 审核拒绝 |
| Published | 已正式发布 |
| Hidden | 已隐藏或下架 |

状态变化由服务端权限控制。

创作者不能自行将投稿设置为 Published。

## 5.5 创作者权限边界

Creator 只能：

- 查看自己的投稿；
- 编辑允许修改的内容；
- 提交审核；
- 查看审核反馈；
- 管理自己的公开资料。

Creator 不得：

- 修改其他创作者的游戏；
- 修改自己的审核结果；
- 修改自己的发布状态；
- 直接操作平台排行榜；
- 绕过审核公开游戏。

---

# 6. 游戏审核制度

这是 OEECO 创作者生态最重要的管理规则。

## 6.1 审核原则

**每款游戏都必须单独审核。**

即使创作者之前已经有十款成功发布的游戏，第十一款仍然需要审核。

首次投稿通过代表创作者获得正常运营资格，不代表以后所有作品自动获得发布权。

## 6.2 审核流程

Creator 提交游戏后进入 Pending。

Owner 在 Admin Dashboard 中检查：

1. 游戏能否正常加载和游玩；
2. 游戏玩法和完成度；
3. 美术及音效质量；
4. 桌面端和移动端体验；
5. 游戏素材和知识产权；
6. 游戏运行安全；
7. 页面信息、封面和操作说明；
8. 是否符合 OEECO 平台要求。

审核结果：

### Approved

- 游戏正式发布；
- 加入 OEECO 游戏库；
- 可以进入 Latest；
- 根据真实游玩数据参与 Most Played；
- 如果是创作者首款游戏，开放公开 Creator Profile。

### Needs Revision

- 提供明确修改意见；
- 创作者可以修改；
- 修改完成后重新提交；
- 重新进入审核队列。

### Rejected

- 不予发布；
- 保留审核记录；
- 向创作者说明原因。

## 6.3 已发布游戏的更新

建议采用以下规则：

- 游戏代码、运行地址、核心玩法、数据收集方式、外部依赖等重大变更，需要重新审核。
- 轻微文字修正等不影响游戏安全和实际体验的修改，可以直接更新。
- 是否属于重大变更由 Owner 最终判断。

重新审核期间，已有正常发布版本原则上继续运行，除非发现安全、版权或其他必须立即下架的问题。

## 6.4 审核历史

每次审核都应保留：

- 游戏 ID；
- 创作者 ID；
- 提交版本；
- 提交时间；
- 审核结果；
- 审核意见；
- Owner 操作记录；
- 审核时间。

不能通过覆盖当前状态的方式丢失历史审核记录。

---

# 7. Creator Public Profile

**路由：`/creators/[username]`**

公开创作者主页。

## 7.1 开放条件

满足以下条件后开放：

- Creator Profile 已建立；
- 至少一款游戏审核通过；
- 至少一款游戏正式发布。

在此之前：

- Creator Profile 仅在 Creator Studio 内可见；
- 公开路由不展示私人资料；
- 不进入公开创作者列表。

## 7.2 页面内容

建议包括：

- 创作者头像；
- Display Name；
- Username；
- Bio；
- Published Games；
- 每款游戏的封面及链接。

公开主页只展示已发布作品。

不展示：

- 个人邮箱；
- 草稿；
- Pending；
- Rejected；
- 审核意见；
- 内部统计和管理信息。

如果创作者所有公开游戏都被下架，公开主页应暂时隐藏，直到重新拥有公开游戏。

---

# 8. Admin Dashboard

**路由：`/admin`**

Owner 专用平台管理后台。

不放在普通玩家主导航中。

所有管理操作必须通过服务端验证 Owner 权限。

## 8.1 Overview

显示：

- 游戏总数；
- 已发布游戏；
- 待审核游戏；
- 创作者数量；
- 玩家数量；
- 真实游戏开局统计。

不使用虚构数据。

## 8.2 Submission Review

最优先的管理模块。

提供：

- Pending Queue；
- In Review；
- Needs Revision；
- Published；
- Rejected；
- Hidden。

Owner 可以：

- 查看游戏；
- 实际测试游戏；
- 查看投稿资料；
- 查看创作者资料；
- 批准；
- 要求修改；
- 拒绝；
- 隐藏已发布游戏。

审核操作必须留下可追溯记录。

## 8.3 Game Management

统一管理所有游戏：

- 游戏名称；
- 游戏 ID；
- 游戏 URL；
- 创作者；
- 封面；
- 预览视频；
- 分类；
- 发布状态；
- 上架时间。

支持：

- 修改游戏资料；
- 上下架；
- 隐藏；
- 恢复；
- 调整游戏展示信息。

不得随意改变已有游戏 URL 和存档。

## 8.4 Creator Management

管理全部创作者：

- Creator Profile；
- Username；
- 公开状态；
- 投稿数量；
- 已发布游戏；
- 审核历史。

必要时支持暂停创作者账号的投稿权限。

## 8.5 User Management

初期只需要必要的账户管理能力：

- 查询用户；
- 查看用户身份；
- 查看关联创作者资料；
- 查看账户状态。

暂不开发复杂的用户运营系统。

## 8.6 Analytics

未来逐步增加：

- 游戏真实开局量；
- 游戏活跃表现；
- 玩家留存；
- 游戏排名趋势；
- 创作者游戏表现。

必须建立在可信数据上。

## 8.7 Revenue Management

作为长期模块保留：

- 广告收入；
- 创作者收益；
- 平台分成；
- 结算记录。

当前不开发复杂结算功能。

---

# 9. 路由规划

| 路由 | 页面 |
|---|---|
| `/account` | Player Account |
| `/creator` | Creator Studio |
| `/creator/profile` | Creator Profile 管理 |
| `/creator/submissions` | 投稿管理 |
| `/creators/[username]` | 公开创作者主页 |
| `/admin` | Owner 管理后台 |

原有 `/account` 创作者工作台需要迁移到 `/creator`。

迁移要求：

- 保留原有 Creator Profile；
- 保留全部 works；
- 保留投稿状态；
- 保留审核历史；
- 保留现有数据库 ID；
- 更新内部链接；
- 对原有深层链接设计必要的兼容处理。

`/account` 正式改为玩家中心，不再承担创作者管理职责。

---

# 10. 数据库与安全架构

## 10.1 优先复用

现有：

- Supabase Auth；
- profiles；
- works；
- 投稿状态及审核工作流；
- 现有游戏数据。

先检查实际 Schema，再决定是否需要新增字段或表。

不得为了这次调整重建认证系统。

## 10.2 权限控制

必须满足：

1. Player 只能读取和修改自己的私人资料。
2. Creator 只能管理自己的投稿。
3. Creator 不能修改审核结果。
4. Creator 不能自行发布游戏。
5. 公共用户只能读取允许公开的创作者资料及已发布游戏。
6. Admin 权限必须经过可信服务端验证。
7. 用户不能通过修改浏览器请求或 Supabase user_metadata 给自己增加 Admin 权限。
8. Service Role Key 不得暴露在浏览器端。

## 10.3 Owner 权限

初期只有 Owner。

应使用受保护的服务端权限映射或现有可靠的管理权限机制。

不得通过公开的 profiles 修改字段授予管理员权限。

不设置 Reviewer 自助申请。

## 10.4 数据迁移

以增量修改为主。

必须保护：

- 现有 Google 登录；
- 现有 Creator Profile；
- 全部 works；
- 审核历史；
- 游戏发布状态；
- 现有玩家数据；
- 已有游戏存档。

不允许因为改变页面路由而丢失数据库关联。

---

# 11. 实施优先级

## 第一优先级：双身份入口

- 顶部 Account 改为 Player Account；
- Footer 增加 Creator Studio；
- 原 `/account` 创作者工作台迁移到 `/creator`；
- 保留现有 Google 登录；
- 实现 Creator Profile 开放注册；
- 保留现有投稿和审核流程。

## 第二优先级：Owner 审核后台

- `/admin`；
- Owner 权限验证；
- Submission Review；
- 游戏批准、修改、拒绝；
- 审核历史。

## 第三优先级：公开创作者主页

- 首款游戏通过审核后开放；
- 公开已发布游戏；
- 私人资料保护；
- Creator Profile 管理。

## 第四优先级：玩家体验完善

- 收藏；
- 跨设备记录；
- 游戏成就；
- 更丰富的账户中心。

## 第五优先级：商业化扩展

- 创作者分析；
- 广告收入；
- 收益分配；
- 结算。

---

# 12. 验收标准

### Player

- 游客不登录也可以游玩。
- Google 登录正常。
- Account 进入玩家中心。
- 玩家资料不会泄露给其他用户。
- Creator Studio 入口正常。

### Creator

- 登录玩家可以直接创建 Creator Profile。
- 不需要人工批准创作者身份。
- 可以创建和管理自己的游戏草稿。
- 可以提交游戏审核。
- 不能自行批准或发布游戏。
- 不能访问其他创作者的私人投稿。
- 首款游戏发布前，公开主页不可访问。

### Review

- 每款新游戏都进入审核队列。
- 只有 Owner 可以审核。
- 批准后才允许公开发布。
- Needs Revision 可以重新提交。
- 审核历史可追溯。
- 已发布游戏不会因其他投稿自动受到影响。

### Public Creator Profile

- 首款游戏正式发布后开放。
- 只显示已发布游戏。
- 不显示私人邮箱和审核信息。
- 没有公开游戏时不开放。

### Admin

- 非 Owner 不能访问。
- Owner 可以管理全部游戏和创作者。
- 不能通过前端伪造管理权限。
- 所有关键操作都有记录。

### Regression

- 八款现有游戏正常。
- 游戏 URL 不丢失。
- 游戏存档不丢失。
- 原有 Creator Profile 和 works 完整保留。
- 原有 Google 登录和生产认证不回归。
- Sitemap、Canonical 和 ads.txt 不受意外影响。

---

# 13. 产品决策锁定

以下决定已经获得 Owner 明确批准：

1. 普通玩家与创作者共用同一账户。
2. 顶部 Account 是普通玩家入口。
3. Footer 是 Creator Studio 入口。
4. 创作者开放注册，无需资格预审。
5. 首次游戏必须审核。
6. 后续每款游戏都必须审核。
7. 创作者公开主页在首款游戏正式发布后开放。
8. 初期只有 Owner 拥有审核权限。
9. Creator 不能自行发布游戏。
10. 不提前建设复杂的创作者结算系统。

以上属于 OEECO 双身份及管理体系的产品决策基线。

任何实施方案都必须遵守这些规则。技术实现可以优化，但不能擅自改变产品决策。

## 本地实施与生产切换说明 · 2026-12-09

### 账户与公开入口

- 顶部 Account 进入 `/account`。最近游玩来自当前浏览器记录的真实开局，兼容原有最后游玩记录。
- Footer 的 Creator Studio 进入 `/creator`。历史投稿作者自动取得工作台资格，其他玩家可主动创建资料。资料编辑和投稿列表分别使用 `/creator/profile` 和 `/creator/submissions`。旧 `/upload` 和带 `submitted` 参数或作品锚点的 Account 链接仍然可用。
- 本版采用 Owner 批准的方案 A。投稿人提供游戏运行链接、封面链接、介绍和操作说明。旧浏览器草稿由当前用户明确选择导入。数据库版本保存提交时的 URL 和资料。外部站点控制该 URL 实际提供的游戏内容。
- 已有公开游戏的作者使用 `/creators/[username]`。旧 UUID 和曾用用户名可跳转到当前主页。下架最后一款公开游戏后，主页随之退出公开目录。官方作品沿用 `oeeco-studio`。

### 数据与审核

- [双身份迁移](../../supabase/migrations/20261210030000_dual_identity.sql) 为历史投稿建立带标记的当前快照。旧审核意见、时间、周期和状态保留在原记录中。新决定从切换之时开始写入审核事件。
- `work_versions` 记录各次提交的资料和审核状态。`works.public_version_id` 指向对外提供的版本。Owner 批准时，在同一数据库事务内切换公开资料、版本指针和标签。审核中的更新保留原有公开版本。四款代码内置游戏使用各自原有的游戏标识和独立可见性记录。
- 每次后台请求验证当前 Auth 用户，管理函数再次检查受保护的 `oeeco_private.owners`。迁移创建空的 Owner 表。既有创作者和原共享口令均不自动取得管理权限。
- [真实角色回归脚本](../../scripts/check-dual-identity.sql) 在隔离测试库运行，使用三个测试 Auth 用户和已绑定的测试 Owner，所有测试写入在事务末尾回滚。

### 生产发布条件

1. 取得 Owner 对迁移和发布的单独授权。通过受控渠道核对其实际 Supabase Auth 用户 UUID。核对可恢复的数据库备份，以及迁移历史、大小写归一后用户名唯一性、资料、作品、标签、作者和原审核字段。
2. 安排协调切换窗口，暂停旧工作台写入，封闭仍可能使用旧共享口令的部署入口。在新应用与新数据库同时就绪前保持写入暂停。
3. 执行一次增量迁移。由受信任的数据库管理员绑定已确认的 Owner UUID，核对版本基线、原记录和关联，确认 PostgREST 已载入新结构。
4. 使用生产环境配置重新构建并切换应用。验证 Google 实际授权、三个工作区回跳、Owner 与普通用户权限，以及既有公开游戏、作者主页和 sitemap，随后开放写入。
5. 迁移事务失败会整体回滚。若事务已提交而应用验收失败，继续暂停写入并保留版本和审核事件，在匹配的新结构上修复。恢复到备份点前须核对切换后产生的数据及其恢复方式。

**END OF SPECIFICATION**
