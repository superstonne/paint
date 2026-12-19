-- 每发布一次加一行，最新的那行生效
CREATE TABLE IF NOT EXISTS releases(id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '', config TEXT NOT NULL);
-- 记时间用的几个小标记：app 最近一次来取，wrong:… 某个来源输错密码的次数（来源只存摘要）
CREATE TABLE IF NOT EXISTS marks(name TEXT PRIMARY KEY, at INTEGER NOT NULL, count INTEGER NOT NULL);
