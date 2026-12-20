-- 每发布一次加一行，最新的那行生效
CREATE TABLE IF NOT EXISTS releases(id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '', config TEXT NOT NULL);
-- 定时发布：最多一条，到点后第一次有人来取时搬进 releases
CREATE TABLE IF NOT EXISTS plans(id INTEGER PRIMARY KEY CHECK(id=1), at INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '', config TEXT NOT NULL);
-- App 每来取一次记一行，只留最近 200 行。had_ 是它手上那版，got_ 是云端当时的版本，done 是全部取完的时间，expires 是那台 iPad 上的 App 哪天到期
-- had_stories、got_stories 现在记的是英语包的版本：线上的表早就建好了，列名不好改
CREATE TABLE IF NOT EXISTS visits(id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, app TEXT NOT NULL, had_pages INTEGER NOT NULL, had_stories INTEGER NOT NULL, got_pages INTEGER NOT NULL, got_stories INTEGER NOT NULL, release INTEGER NOT NULL, expires INTEGER NOT NULL DEFAULT 0, done INTEGER);
-- 记时间用的几个小标记：wrong:… 某个来源输错密码的次数（来源只存摘要）
CREATE TABLE IF NOT EXISTS marks(name TEXT PRIMARY KEY, at INTEGER NOT NULL, count INTEGER NOT NULL);
