<!-- 姓名：张轩铭 | 学号：24001010312 | 时间：2026-12-01 | 大模型：DeepSeek-V4.1-Flash -->

# 数据库结构与测试数据（追加写入，禁止覆盖）

> 仅凭本文件即可在新机器上完整重建数据库：依次执行以下 SQL 即可。

## 1. 创建数据库

```sql
CREATE DATABASE IF NOT EXISTS zhang_repeat_cleaner
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_general_ci;

USE zhang_repeat_cleaner;
```

## 2. 清理批次表 zhang_clean_batch

```sql
CREATE TABLE IF NOT EXISTS zhang_clean_batch (
  zhang_id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  zhang_batch_code VARCHAR(40) NOT NULL COMMENT '批次编码',
  zhang_source_type ENUM('paste','file') NOT NULL DEFAULT 'paste' COMMENT '输入方式',
  zhang_file_name VARCHAR(255) DEFAULT NULL COMMENT '上传文件名',
  zhang_strictness ENUM('strict','medium','loose') NOT NULL DEFAULT 'medium' COMMENT '匹配严格度',
  zhang_ignore_punct TINYINT(1) NOT NULL DEFAULT 0 COMMENT '忽略标点',
  zhang_ignore_space TINYINT(1) NOT NULL DEFAULT 0 COMMENT '忽略换行空格',
  zhang_ignore_case TINYINT(1) NOT NULL DEFAULT 0 COMMENT '忽略大小写',
  zhang_engine VARCHAR(20) NOT NULL DEFAULT 'local' COMMENT '识别引擎：llm/local',
  zhang_status ENUM('detected','applied','rolledback') NOT NULL DEFAULT 'detected' COMMENT '批次状态',
  zhang_original_text LONGTEXT NOT NULL COMMENT '原始全文（只读备份）',
  zhang_current_text LONGTEXT NOT NULL COMMENT '当前生效文本',
  zhang_created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  zhang_updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (zhang_id),
  UNIQUE KEY uk_batch_code (zhang_batch_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='重复文本清理批次';
```

## 3. 重复分组表 zhang_clean_group

```sql
CREATE TABLE IF NOT EXISTS zhang_clean_group (
  zhang_id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  zhang_batch_code VARCHAR(40) NOT NULL COMMENT '批次编码',
  zhang_group_no INT NOT NULL COMMENT '分组序号（批次内唯一）',
  zhang_confidence DECIMAL(5,2) NOT NULL DEFAULT 0 COMMENT '重复置信度（0-100）',
  zhang_explanation TEXT COMMENT 'AI 判定解释',
  zhang_status ENUM('pending','kept','deleted','rejected') NOT NULL DEFAULT 'pending' COMMENT '分组状态',
  zhang_is_ai TINYINT(1) NOT NULL DEFAULT 1 COMMENT '是否 AI 识别',
  zhang_created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (zhang_id),
  UNIQUE KEY uk_batch_group (zhang_batch_code, zhang_group_no),
  KEY idx_batch (zhang_batch_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='重复文本分组';
```

## 4. 分组条目表 zhang_clean_item

```sql
CREATE TABLE IF NOT EXISTS zhang_clean_item (
  zhang_id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  zhang_batch_code VARCHAR(40) NOT NULL COMMENT '批次编码',
  zhang_group_no INT NOT NULL COMMENT '分组序号',
  zhang_item_no INT NOT NULL COMMENT '条目序号（分组内唯一）',
  zhang_content TEXT NOT NULL COMMENT '条目原文',
  zhang_char_start INT NOT NULL DEFAULT 0 COMMENT '在原文中的起始偏移',
  zhang_char_end INT NOT NULL DEFAULT 0 COMMENT '在原文中的结束偏移',
  zhang_role ENUM('keep','remove') NOT NULL DEFAULT 'keep' COMMENT '默认保留或移除',
  zhang_created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (zhang_id),
  KEY idx_batch_group (zhang_batch_code, zhang_group_no)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='重复分组内的文本条目';
```

## 5. 操作日志表 zhang_clean_log

```sql
CREATE TABLE IF NOT EXISTS zhang_clean_log (
  zhang_id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  zhang_batch_code VARCHAR(40) NOT NULL COMMENT '批次编码',
  zhang_action VARCHAR(40) NOT NULL COMMENT '动作：detect/apply/rollback/reject/adjust',
  zhang_actor ENUM('ai','user','system') NOT NULL COMMENT '操作者',
  zhang_target VARCHAR(80) DEFAULT NULL COMMENT '操作对象',
  zhang_detail VARCHAR(500) DEFAULT NULL COMMENT '操作说明',
  zhang_created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (zhang_id),
  KEY idx_batch (zhang_batch_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='清理操作日志';
```

## 6. 原文备份表 zhang_clean_backup

```sql
CREATE TABLE IF NOT EXISTS zhang_clean_backup (
  zhang_id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  zhang_batch_code VARCHAR(40) NOT NULL COMMENT '批次编码',
  zhang_version INT NOT NULL COMMENT '备份版本号',
  zhang_text LONGTEXT NOT NULL COMMENT '备份文本快照',
  zhang_note VARCHAR(255) DEFAULT NULL COMMENT '备份说明',
  zhang_created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (zhang_id),
  UNIQUE KEY uk_batch_version (zhang_batch_code, zhang_version),
  KEY idx_batch (zhang_batch_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='清理前文本备份，用于一键回滚';
```

## 7. 测试数据

### 7.1 批次（8 条）

```sql
INSERT INTO zhang_clean_batch
(zhang_batch_code, zhang_source_type, zhang_file_name, zhang_strictness, zhang_ignore_punct, zhang_ignore_space, zhang_ignore_case, zhang_engine, zhang_status, zhang_original_text, zhang_current_text)
VALUES
('SEED-20261201-01','paste',NULL,'medium',1,1,0,'local','detected',
 '本次周会主要讨论新版本上线计划。\n客户反馈登录流程需要优化。\n本次周会主要讨论了新版本的上线计划。\n客户反馈指出登录流程亟需优化。\n研发预计下周完成剩余功能开发。',
 '本次周会主要讨论新版本上线计划。\n客户反馈登录流程需要优化。\n本次周会主要讨论了新版本的上线计划。\n客户反馈指出登录流程亟需优化。\n研发预计下周完成剩余功能开发。'),
('SEED-20261201-02','file','weekly_report.txt','medium',1,1,0,'local','detected',
 '本周完成了接口联调与压力测试。\n用户模块已完成开发，进入测试。\n本周已完成接口联调以及压力测试。\n用户模块的开发已经完成，目前进入测试阶段。\n下周计划启动灰度发布。',
 '本周完成了接口联调与压力测试。\n用户模块已完成开发，进入测试。\n本周已完成接口联调以及压力测试。\n用户模块的开发已经完成，目前进入测试阶段。\n下周计划启动灰度发布。'),
('SEED-20261201-03','paste',NULL,'loose',1,1,0,'local','detected',
 '登录页需支持手机号验证码登录。\n系统应允许用户通过手机号加验证码的方式登录。\n订单列表需要支持按时间筛选。\n订单列表应能按时间范围进行筛选查看。',
 '登录页需支持手机号验证码登录。\n系统应允许用户通过手机号加验证码的方式登录。\n订单列表需要支持按时间筛选。\n订单列表应能按时间范围进行筛选查看。'),
('SEED-20261201-04','paste',NULL,'strict',1,1,0,'local','detected',
 '请各部门于本周五前提交年度总结。\n各部门须在本周五之前完成年度总结的提交。\n逾期未提交的将影响部门考核。\n未按时提交的部门将影响其考核结果。',
 '请各部门于本周五前提交年度总结。\n各部门须在本周五之前完成年度总结的提交。\n逾期未提交的将影响部门考核。\n未按时提交的部门将影响其考核结果。'),
('SEED-20261201-05','file','service_script.txt','medium',1,1,0,'local','detected',
 '您好，您的订单正在配送中，请耐心等待。\n亲，您的订单目前正在配送途中，请您耐心等候。\n如遇问题可随时联系我们客服。\n若您遇到任何问题，可以随时联系我们的客服人员。',
 '您好，您的订单正在配送中，请耐心等待。\n亲，您的订单目前正在配送途中，请您耐心等候。\n如遇问题可随时联系我们客服。\n若您遇到任何问题，可以随时联系我们的客服人员。'),
('SEED-20261201-06','paste',NULL,'medium',1,1,0,'local','detected',
 '本文提出了一种基于深度学习的文本去重方法。\n本研究提出了一种利用深度学习的文本去重方案。\n实验结果表明该方法具有较高准确率。\n实验结果显示该方案具备较高的准确率。',
 '本文提出了一种基于深度学习的文本去重方法。\n本研究提出了一种利用深度学习的文本去重方案。\n实验结果表明该方法具有较高准确率。\n实验结果显示该方案具备较高的准确率。'),
('SEED-20261201-07','file','training.md','loose',1,1,0,'local','detected',
 '季度目标是提升客户满意度。\n本季度的主要目标在于提高客户满意度。\n团队需要加强跨部门协作。\n团队应当进一步加强跨部门之间的协作。',
 '季度目标是提升客户满意度。\n本季度的主要目标在于提高客户满意度。\n团队需要加强跨部门协作。\n团队应当进一步加强跨部门之间的协作。'),
('SEED-20261201-08','paste',NULL,'medium',1,1,1,'local','detected',
 '感谢您一直以来对我们工作的支持。\n衷心感谢您长期以来对我们工作的支持与帮助。\n如有疑问请随时与我联系。\n若您有任何疑问，请随时与我取得联系。',
 '感谢您一直以来对我们工作的支持。\n衷心感谢您长期以来对我们工作的支持与帮助。\n如有疑问请随时与我联系。\n若您有任何疑问，请随时与我取得联系。');
```

### 7.2 重复分组（8 条）

```sql
INSERT INTO zhang_clean_group
(zhang_batch_code, zhang_group_no, zhang_confidence, zhang_explanation, zhang_status, zhang_is_ai)
VALUES
('SEED-20261201-01',1,88.50,'两段均表达「本次周会讨论新版本上线计划」，仅「讨论/讨论了」「的」等虚词差异，语义高度重复。','pending',1),
('SEED-20261201-02',1,84.20,'两句都在说明「本周完成接口联调与压力测试」，属于同义改写，可合并保留一句。','pending',1),
('SEED-20261201-03',1,79.60,'两句都要求「支持手机号验证码登录」，只是句式不同，语义重复。','pending',1),
('SEED-20261201-04',1,76.30,'两句都要求「各部门本周五前提交年度总结」，表达冗余，建议合并。','pending',1),
('SEED-20261201-05',1,82.40,'两句都是安抚用户「订单正在配送，请耐心等待」，属于客服话术重复。','pending',1),
('SEED-20261201-06',1,85.10,'两句都描述「基于深度学习的文本去重方法」，仅用词不同，语义一致。','pending',1),
('SEED-20261201-07',1,74.80,'两句都表达「提升客户满意度」的季度目标，属于换说法复述。','pending',1),
('SEED-20261201-08',1,80.90,'两句都在感谢对方长期支持，语义重复，可保留其一。','pending',1);
```

### 7.3 分组条目（16 条）

```sql
INSERT INTO zhang_clean_item
(zhang_batch_code, zhang_group_no, zhang_item_no, zhang_content, zhang_char_start, zhang_char_end, zhang_role)
VALUES
('SEED-20261201-01',1,1,'本次周会主要讨论新版本上线计划。',0,16,'keep'),
('SEED-20261201-01',1,2,'本次周会主要讨论了新版本的上线计划。',33,51,'remove'),
('SEED-20261201-02',1,1,'本周完成了接口联调与压力测试。',0,15,'keep'),
('SEED-20261201-02',1,2,'本周已完成接口联调以及压力测试。',31,47,'remove'),
('SEED-20261201-03',1,1,'登录页需支持手机号验证码登录。',0,15,'keep'),
('SEED-20261201-03',1,2,'系统应允许用户通过手机号加验证码的方式登录。',16,41,'remove'),
('SEED-20261201-04',1,1,'请各部门于本周五前提交年度总结。',0,16,'keep'),
('SEED-20261201-04',1,2,'各部门须在本周五之前完成年度总结的提交。',17,39,'remove'),
('SEED-20261201-05',1,1,'您好，您的订单正在配送中，请耐心等待。',0,20,'keep'),
('SEED-20261201-05',1,2,'亲，您的订单目前正在配送途中，请您耐心等候。',21,45,'remove'),
('SEED-20261201-06',1,1,'本文提出了一种基于深度学习的文本去重方法。',0,21,'keep'),
('SEED-20261201-06',1,2,'本研究提出了一种利用深度学习的文本去重方案。',22,43,'remove'),
('SEED-20261201-07',1,1,'季度目标是提升客户满意度。',0,13,'keep'),
('SEED-20261201-07',1,2,'本季度的主要目标在于提高客户满意度。',14,33,'remove'),
('SEED-20261201-08',1,1,'感谢您一直以来对我们工作的支持。',0,16,'keep'),
('SEED-20261201-08',1,2,'衷心感谢您长期以来对我们工作的支持与帮助。',17,41,'remove');
```

### 7.4 操作日志（10 条）

```sql
INSERT INTO zhang_clean_log
(zhang_batch_code, zhang_action, zhang_actor, zhang_target, zhang_detail)
VALUES
('SEED-20261201-01','detect','ai','分组1','AI 识别到 1 组语义重复，置信度 88.50%'),
('SEED-20261201-02','detect','ai','分组1','AI 识别到 1 组语义重复，置信度 84.20%'),
('SEED-20261201-03','detect','ai','分组1','AI 识别到 1 组语义重复，置信度 79.60%'),
('SEED-20261201-04','detect','ai','分组1','AI 识别到 1 组语义重复，置信度 76.30%'),
('SEED-20261201-05','detect','ai','分组1','AI 识别到 1 组语义重复，置信度 82.40%'),
('SEED-20261201-06','detect','ai','分组1','AI 识别到 1 组语义重复，置信度 85.10%'),
('SEED-20261201-07','detect','ai','分组1','AI 识别到 1 组语义重复，置信度 74.80%'),
('SEED-20261201-08','detect','ai','分组1','AI 识别到 1 组语义重复，置信度 80.90%'),
('SEED-20261201-03','reject','user','分组1','用户标记为误判，本批次后续识别将减少同类判定'),
('SEED-20261201-04','adjust','user','分组1','用户手动将保留版本调整为条目1');
```

### 7.5 原文备份（8 条）

```sql
INSERT INTO zhang_clean_backup
(zhang_batch_code, zhang_version, zhang_text, zhang_note)
VALUES
('SEED-20261201-01',1,'本次周会主要讨论新版本上线计划。\n客户反馈登录流程需要优化。\n本次周会主要讨论了新版本的上线计划。\n客户反馈指出登录流程亟需优化。\n研发预计下周完成剩余功能开发。','识别前原文备份'),
('SEED-20261201-02',1,'本周完成了接口联调与压力测试。\n用户模块已完成开发，进入测试。\n本周已完成接口联调以及压力测试。\n用户模块的开发已经完成，目前进入测试阶段。\n下周计划启动灰度发布。','识别前原文备份'),
('SEED-20261201-03',1,'登录页需支持手机号验证码登录。\n系统应允许用户通过手机号加验证码的方式登录。\n订单列表需要支持按时间筛选。\n订单列表应能按时间范围进行筛选查看。','识别前原文备份'),
('SEED-20261201-04',1,'请各部门于本周五前提交年度总结。\n各部门须在本周五之前完成年度总结的提交。\n逾期未提交的将影响部门考核。\n未按时提交的部门将影响其考核结果。','识别前原文备份'),
('SEED-20261201-05',1,'您好，您的订单正在配送中，请耐心等待。\n亲，您的订单目前正在配送途中，请您耐心等候。\n如遇问题可随时联系我们客服。\n若您遇到任何问题，可以随时联系我们的客服人员。','识别前原文备份'),
('SEED-20261201-06',1,'本文提出了一种基于深度学习的文本去重方法。\n本研究提出了一种利用深度学习的文本去重方案。\n实验结果表明该方法具有较高准确率。\n实验结果显示该方案具备较高的准确率。','识别前原文备份'),
('SEED-20261201-07',1,'季度目标是提升客户满意度。\n本季度的主要目标在于提高客户满意度。\n团队需要加强跨部门协作。\n团队应当进一步加强跨部门之间的协作。','识别前原文备份'),
('SEED-20261201-08',1,'感谢您一直以来对我们工作的支持。\n衷心感谢您长期以来对我们工作的支持与帮助。\n如有疑问请随时与我联系。\n若您有任何疑问，请随时与我取得联系。','识别前原文备份');
```

---

## 8. 内容管理模块（用户 / 分类 / 文章 / 收藏）

> 执行时间：2026-12-03。以下 SQL 均使用 `INSERT IGNORE`，可重复执行。

### 8.1 用户表 zhang_user

```sql
CREATE TABLE IF NOT EXISTS zhang_user (
  zhang_id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  zhang_username VARCHAR(20) NOT NULL COMMENT '登录用户名',
  zhang_password VARCHAR(255) NOT NULL COMMENT '密码哈希（scrypt$saltHex$hashHex）',
  zhang_nickname VARCHAR(50) NOT NULL DEFAULT '' COMMENT '昵称',
  zhang_avatar VARCHAR(255) DEFAULT NULL COMMENT '头像地址',
  zhang_email VARCHAR(100) DEFAULT NULL COMMENT '邮箱',
  zhang_phone VARCHAR(20) DEFAULT NULL COMMENT '手机号',
  zhang_role ENUM('user','admin') NOT NULL DEFAULT 'user' COMMENT '角色',
  zhang_status TINYINT(1) NOT NULL DEFAULT 1 COMMENT '状态：1 正常 0 禁用',
  zhang_created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  zhang_updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (zhang_id),
  UNIQUE KEY uk_username (zhang_username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户表';
```

### 8.2 分类表 zhang_category

```sql
CREATE TABLE IF NOT EXISTS zhang_category (
  zhang_id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  zhang_name VARCHAR(50) NOT NULL COMMENT '分类名称',
  zhang_sort INT NOT NULL DEFAULT 0 COMMENT '排序值，越小越靠前',
  zhang_status TINYINT(1) NOT NULL DEFAULT 1 COMMENT '状态：1 启用 0 停用',
  zhang_created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (zhang_id),
  UNIQUE KEY uk_name (zhang_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='文章分类表';
```

### 8.3 文章表 zhang_article

```sql
CREATE TABLE IF NOT EXISTS zhang_article (
  zhang_id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  zhang_category_id INT UNSIGNED NOT NULL COMMENT '分类 ID',
  zhang_title VARCHAR(200) NOT NULL COMMENT '标题',
  zhang_summary VARCHAR(500) NOT NULL DEFAULT '' COMMENT '摘要',
  zhang_cover VARCHAR(255) DEFAULT NULL COMMENT '封面图地址',
  zhang_content LONGTEXT NOT NULL COMMENT '正文',
  zhang_views INT NOT NULL DEFAULT 0 COMMENT '浏览量',
  zhang_status TINYINT(1) NOT NULL DEFAULT 1 COMMENT '状态：1 已发布 0 草稿',
  zhang_created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  zhang_updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (zhang_id),
  UNIQUE KEY uk_title (zhang_title),
  KEY idx_category (zhang_category_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='文章表';
```

### 8.4 收藏表 zhang_favorite

```sql
CREATE TABLE IF NOT EXISTS zhang_favorite (
  zhang_id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  zhang_user_id INT UNSIGNED NOT NULL COMMENT '用户 ID',
  zhang_article_id INT UNSIGNED NOT NULL COMMENT '文章 ID',
  zhang_created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '收藏时间',
  PRIMARY KEY (zhang_id),
  UNIQUE KEY uk_user_article (zhang_user_id, zhang_article_id),
  KEY idx_article (zhang_article_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='文章收藏表';
```

### 8.5 用户测试数据（8 条，密码均为 123456，admin 为管理员）

```sql
INSERT IGNORE INTO zhang_user
(zhang_id, zhang_username, zhang_password, zhang_nickname, zhang_avatar, zhang_email, zhang_phone, zhang_role, zhang_status, zhang_created_at)
VALUES
(1,'admin','scrypt$d6c981f3a54694b123eb8fc7aa9664c7$e125a5a61a3085b1ec16a1a463f7efa51a35b8f4d5c96b07f6aecc769c29ea9b5d56256a76792735cd63037e167472ce02272d667ac91264472624f427ee9dd8','系统管理员',NULL,'admin@zhangclean.local','13800000001','admin',1,'2026-11-01 09:00:00'),
(2,'demo','scrypt$ce73f7407e7f3508a93e2c6e12ae273b$297152c6c832b2ec4639df858ad91b1efb2af2ad1523b393bc19568585042f5ded49feba50bfa8b3a8f4361fba457abe35847c109c1715caed46c786d4d3791c','演示用户',NULL,'demo@zhangclean.local','13800000002','user',1,'2026-11-02 10:00:00'),
(3,'zhangsan','scrypt$828097b587360b4873f33628c417509f$583ab5cd85768b24b6dae6c781bc7b55876e1bc60e5b73d6379a0f62e1401e679ccbf6a0cdf6686176d33ee18a719c7aeb9d600e8f38fdae1a642d5211b50da1','张三',NULL,'zhangsan@zhangclean.local','13800000003','user',1,'2026-11-03 11:00:00'),
(4,'lisi','scrypt$cd17c88d6855b31da17a7b51ac567945$e16837165eb1086921d032df70a3d8f99e87029f3a49021d3eb12ac6f224cf00c98a0df1f47afa6ce73f16706dd67518d249dc297be713840b0a9828d82a02c9','李四',NULL,'lisi@zhangclean.local','13800000004','user',1,'2026-11-04 12:00:00'),
(5,'wangwu','scrypt$4a59e9a47083bdce69919db9e1cabe01$680a846bbc77b9cce98d3dcbb3fa524a6645e1317bb58f873522d5ea288035968c9170631e6f60466164bc64ba6b5f1c4de394166e63dc427e9c5b8d7a865037','王五',NULL,'wangwu@zhangclean.local','13800000005','user',1,'2026-11-05 13:00:00'),
(6,'zhaoliu','scrypt$505e40858d6d907cfdc7f6c593c57342$e073587ddf28f7ff7cb1b85afcbda0b7c83fdfb5ee5f72f3bc40e8f8de0a730434c081670b1285746cbd33eddb79b850c8142ff1ec4751206097c1d1aee5d82c','赵六',NULL,'zhaoliu@zhangclean.local','13800000006','user',1,'2026-11-06 14:00:00'),
(7,'sunqi','scrypt$43590aa30e0603d90eb5394ef1005b9a$49e6ec8082b947266890d5961bda6b8bd7d8254b689d4f44915d8edbb5f413c1c79fc7c2089f1706d00cfe0199b9dcd0f3cd1a8de93824d3e0f4fa6fddaa59d5','孙七',NULL,'sunqi@zhangclean.local','13800000007','user',1,'2026-11-07 15:00:00'),
(8,'zhouba','scrypt$f55acab899f9cdfb53f605aef2531e6c$dc3391c1ae75fe351abdfc925bff37b60eb98becad350523d3acbcca855296d1ef640eb3b15b3b42ce7dd290f69c4cdf485d3be967cd1b452fe6b5c32e10b567','周八',NULL,'zhouba@zhangclean.local','13800000008','user',1,'2026-11-08 16:00:00');
```

### 8.6 分类测试数据（8 条）

```sql
INSERT IGNORE INTO zhang_category
(zhang_id, zhang_name, zhang_sort, zhang_status, zhang_created_at)
VALUES
(1,'模板中心',1,1,'2026-11-01 09:10:00'),
(2,'帮助文档',2,1,'2026-11-01 09:20:00'),
(3,'使用技巧',3,1,'2026-11-01 09:30:00'),
(4,'行业案例',4,1,'2026-11-01 09:40:00'),
(5,'更新日志',5,1,'2026-11-01 09:50:00'),
(6,'常见问题',6,1,'2026-11-01 10:00:00'),
(7,'数据安全',7,1,'2026-11-01 10:10:00'),
(8,'产品公告',8,1,'2026-11-01 10:20:00');
```

### 8.7 文章测试数据（8 条）

```sql
INSERT IGNORE INTO zhang_article
(zhang_id, zhang_category_id, zhang_title, zhang_summary, zhang_cover, zhang_content, zhang_views, zhang_status, zhang_created_at)
VALUES
(1,3,'办公文本清理入门：三步完成一次高质量去重','从粘贴原文到确认清理结果，用三个步骤说明如何在本工具中完成一次安全、可回滚的文本去重。','images/ai-office-text-cleaner-hero.jpg','第一步是准备原文。将会议纪要、周报或产品文档直接粘贴到清理工作区，也可以上传本地 txt 文件。系统会保留一份原始文本备份，后续任何操作都不会影响这份底稿。\n\n第二步是识别重复。选择合适的匹配严格度，勾选是否忽略标点、换行空格与大小写，然后开始识别。工具会按语义把疑似重复的句子聚合成分组，并给出置信度与判定解释。\n\n第三步是确认清理。逐组查看保留与移除的条目，确认无误后点击应用。清理结果会立即生成，同时保存操作日志与文本快照，方便随时回滚。\n\n整个过程不依赖第三方服务，文本只在本地服务与 MySQL 数据库中流转，适合处理包含客户信息与内部方案的办公材料。',128,1,'2026-11-10 09:00:00'),
(2,2,'语义去重原理：为什么意思相近也能被识别','介绍语义相似度、标点归一化与阈值判定如何配合，让改写过的重复句也能被准确找出。','images/duplicate-text-scanning.jpg','很多重复并不是逐字复制，而是把同一句话换了一种说法。例如“本周完成接口联调”和“本周已完成接口的联调工作”，字面差异不小，但表达的是同一件事。\n\n系统会先做文本切分与归一化，去除多余标点、空白和大小写差异，再结合词序、关键词覆盖率与句式结构计算相似度。相似度超过阈值的句子会被聚合成一个重复分组。\n\n每个分组都会附带置信度与判定解释，帮助用户判断是否真的重复。对于拿不准的结果，用户可以直接驳回，系统会在同一批次中降低同类判定的权重。\n\n需要说明的是，语义去重追求的是“辅助判断”而不是“替用户拍板”。最终保留哪一句，仍由使用者结合上下文决定。',96,1,'2026-11-12 10:00:00'),
(3,6,'严格度怎么选：严格、中等与宽松模式对比','严格模式只合并高度相似的句子，宽松模式覆盖更多改写表达，本文给出不同场景下的选择建议。','images/mysql-database-connection.jpg','严格模式适合合同条款、技术规格等对文字准确性要求极高的材料。只有几乎逐字一致的句子才会被合并，误判概率最低。\n\n中等模式是默认选项，兼顾准确率与召回率。它能识别常见的同义改写和虚词差异，适合周报、会议纪要、产品说明等日常办公文档。\n\n宽松模式会覆盖更多换说法的表达，适合客服话术、营销文案等重复度较高的场景。由于判定条件更宽，建议逐组人工确认后再应用。\n\n除了严格度，还可以组合使用忽略标点、忽略换行空格、忽略大小写三个开关。开关越多，识别越激进，使用时应结合文本特点权衡。',210,1,'2026-11-14 11:00:00'),
(4,2,'导出与回滚：让每一次清理都可逆','清理不是单向删除。本文介绍原文备份、版本快照与导出功能的配合方式。','images/ai-office-text-cleaner-hero.jpg','在应用清理之前，系统会自动保存当前文本快照，并记录操作日志。原始全文从识别开始就作为只读底稿保留，不会被覆盖。\n\n如果对清理结果不满意，可以在批次详情中执行回滚。默认回滚到原始全文，也可以指定某个备份版本，恢复到清理过程中的任意一个节点。\n\n导出支持三种内容：原始全文、清理后文本，以及重复对比清单。对比清单会列出每个分组的置信度、判定解释和条目去留，便于归档或交给同事复核。\n\n建议在导出前先回滚确认一次，确保当前生效文本正是需要交付的版本，再生成最终文件。',173,1,'2026-11-16 14:00:00'),
(5,1,'后台管理入门：文章、分类与用户维护','面向管理员的快速上手说明，覆盖数据概览、文章发布、分类调整与用户管理。','images/duplicate-text-scanning.jpg','登录管理员账号后，后台首页会展示用户数、文章数、分类数与清理任务数，并用折线图呈现近七天的任务趋势。\n\n文章管理支持按标题搜索、按分类筛选，并提供新增、编辑与删除。封面字段填写 images 目录下的相对路径即可，正文支持多段落的纯文本内容。\n\n分类管理用于维护文章归属。排序值越小展示越靠前，停用分类不会删除已有文章，但前台列表将不再展示该分类下的内容。\n\n用户管理可以调整昵称、状态与角色。被禁用的用户无法登录，管理员也不能删除当前正在登录的账号，避免误操作导致后台失去入口。',88,1,'2026-11-18 15:00:00'),
(6,4,'会议纪要实战：从重复表述到清爽文档','以一次跨部门周会为例，展示如何用中等严格度快速合并重复发言记录。','images/mysql-database-connection.jpg','某次跨部门周会记录了四十多条发言，其中大量内容是对同一事项的重复确认，例如“下周完成联调”和“下周五之前把联调做完”。\n\n将全文粘贴进清理工作区后，选择中等严格度，并勾选忽略标点与换行空格。识别结果显示十二个重复分组，多数集中在进度同步与风险提示部分。\n\n逐组确认时，保留信息更完整、措辞更正式的一条，移除重复表述。对于表述角度不同但都有价值的内容，选择驳回而不是删除。\n\n最终纪要由四十多条压缩到二十余条，阅读时间明显缩短，同时没有丢失关键结论与责任人信息。',142,1,'2026-11-20 16:00:00'),
(7,7,'数据安全说明：文本清理过程中的隐私保护','说明文本在识别、存储、导出与删除各环节的处理方式，以及管理员应注意的安全事项。','images/ai-office-text-cleaner-hero.jpg','文本清理服务部署在本地环境中，数据库连接信息仅保存在后端环境变量中，不会写入代码或前端页面。\n\n用户密码使用 scrypt 加盐哈希存储，登录令牌使用 HMAC-SHA256 签名，并设置有效期。令牌只包含用户编号、角色与过期时间，不包含任何密码信息。\n\n清理过程中产生的原文、分组、日志与备份均保存在 MySQL 数据库中。管理员应定期备份数据库，并为数据库账号设置强密码，避免使用默认口令。\n\n如果文本包含敏感信息，建议在清理完成后及时删除对应批次，或在导出后清理数据库中的历史记录，降低数据泄露风险。',115,1,'2026-11-22 17:00:00'),
(8,8,'产品公告：新增收藏、搜索与后台管理能力','本次更新带来文章收藏、关键词搜索与管理后台，办公文本清理工具的内容服务更加完整。','images/duplicate-text-scanning.jpg','本次更新新增文章收藏功能。登录后可以在文章详情页一键收藏，并在个人收藏列表中快速找回常用文档。\n\n文章列表新增关键词搜索，支持按标题与摘要模糊匹配，同时保留分类筛选与分页能力，方便在大量文档中定位内容。\n\n管理后台同步上线，提供数据概览、文章管理、分类管理与用户管理。管理员可以查看近七天清理任务趋势，并维护前台展示的内容。\n\n后续版本将继续完善收藏分组、文章草稿与操作审计等功能，欢迎通过反馈渠道提出建议。',67,1,'2026-11-25 18:00:00');
```

### 8.8 收藏测试数据（8 条）

```sql
INSERT IGNORE INTO zhang_favorite
(zhang_id, zhang_user_id, zhang_article_id, zhang_created_at)
VALUES
(1,2,1,'2026-11-26 09:00:00'),
(2,3,2,'2026-11-26 09:10:00'),
(3,4,3,'2026-11-26 09:20:00'),
(4,5,4,'2026-11-26 09:30:00'),
(5,6,5,'2026-11-26 09:40:00'),
(6,7,6,'2026-11-26 09:50:00'),
(7,8,7,'2026-11-26 10:00:00'),
(8,2,8,'2026-11-26 10:10:00');
```
