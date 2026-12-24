import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { expect, it } from "vitest";

it("빈 DB에서 마이그레이션 후 공개 버전의 소속과 편곡 유일성을 강제한다", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec("PRAGMA foreign_keys=ON");
    for (const file of readdirSync("migrations")
      .filter((f) => f.endsWith(".sql"))
      .sort()) {
      db.exec(readFileSync(`migrations/${file}`, "utf8"));
    }
    db.exec(`INSERT INTO songs(id,title,artist,search_key) VALUES ('a','A','X','ax'),('b','B','X','bx');
 INSERT INTO song_revisions(id,song_id,revision,schema_version,bpm,time_signature,bar_count,parts,engine_version,created_at) VALUES ('r','a',1,1,120,'4/4',1,'["A"]','v3',1);`);
    const insert = db.prepare(
      "INSERT INTO arrangements VALUES (?,'r','solo-kit',?,'[{}]','hash')",
    );
    for (const grade of ["beginner", "middle", "advanced"])
      insert.run(grade, grade);
    expect(() => insert.run("duplicate", "middle")).toThrow(/UNIQUE/);
    expect(() => insert.run("invalid", "intro")).toThrow(/CHECK/);
    const publish = db.prepare(
      "UPDATE songs SET published_revision_id='r',published_at=1 WHERE id=?",
    );
    expect(() => publish.run("b")).toThrow(/FOREIGN KEY/);
    expect(publish.run("a").changes).toBe(1);
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  } finally {
    db.close();
  }
});
