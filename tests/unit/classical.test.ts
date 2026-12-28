import { describe, expect, it } from "vitest";

import { describeClassical } from "@/lib/metadata/classical/describe";
import {
  ALIASES,
  composers,
  famousWorks,
} from "@/lib/metadata/classical/vocabulary";

const read = (title: string, album = "", artist = "") => {
  const programme = describeClassical({ title, album, artist });
  return (
    programme && [
      programme.composer,
      programme.title,
      programme.nickname,
      programme.catalogue,
      programme.movement,
      programme.year,
    ]
  );
};
const HITS = "50 Classical Masterpieces";

describe("classical programme (FR-LIFE-16)", () => {
  // Track names as the stores write them.
  it.each<[title: string, album: string, expected: unknown[]]>([
    [
      'Piano Sonata No. 14 in C-Sharp Minor, Op. 27 No. 2 "Moonlight": I. Adagio sostenuto',
      "Beethoven: Piano Sonatas",
      [
        "贝多芬",
        "第十四钢琴奏鸣曲",
        "月光",
        "Op. 27 No. 2",
        "第一乐章，持续的柔板 Adagio sostenuto",
        1801,
      ],
    ],
    [
      "Cello Suite No. 1 in G Major, BWV 1007: I. Prélude",
      "巴哈: 大提琴无伴奏组曲全套 (2009 Remastered)",
      [
        "巴赫",
        "第一无伴奏大提琴组曲",
        "",
        "BWV 1007",
        "第一曲，前奏曲 Prélude",
        1717,
      ],
    ],
    [
      "Piano Concerto No. 2 in C Minor, Op. 18: II. Adagio sostenuto",
      "Rachmaninoff: The Piano Concertos & Paganini Rhapsody",
      [
        "拉赫玛尼诺夫",
        "第二钢琴协奏曲",
        "拉二",
        "Op. 18",
        "第二乐章，持续的柔板 Adagio sostenuto",
        1900,
      ],
    ],
    [
      "Winterreise, D. 911: No. 1, Gute Nacht",
      "Schubert: Winterreise, D. 911",
      ["舒伯特", "冬之旅", "", "D. 911 No. 1", "第一首，晚安 Gute Nacht", 1827],
    ],
    [
      "Symphony No. 40 in G Minor, K. 550: I. Allegro Molto",
      HITS,
      [
        "莫扎特",
        "第四十交响曲",
        "",
        "K. 550",
        "第一乐章，甚快板 Allegro Molto",
        1788,
      ],
    ],
    [
      "Goldberg Variations, BWV 988 (1955 Recording): Aria",
      "Bach: Goldberg Variations, BWV 988",
      ["巴赫", "哥德堡变奏曲", "", "BWV 988", "咏叹调 Aria", 1741],
    ],
    [
      'Symphony No. 9 in E Minor, Op. 95 "From the New World": II. Largo',
      HITS,
      [
        "德沃夏克",
        "第九交响曲",
        "自新大陆",
        "Op. 95",
        "第二乐章，广板 Largo",
        1893,
      ],
    ],
    [
      "Nocturnes, Op. 9: No. 2 in E-Flat Major",
      "Chopin: Nocturnes",
      ["肖邦", "降 E 大调夜曲", "", "Op. 9 No. 2", "", 1830],
    ],
    [
      "Cello Concerto in E Minor, Op. 85: I. Adagio - Moderato",
      "Elgar: Cello Concerto",
      [
        "埃尔加",
        "大提琴协奏曲",
        "",
        "Op. 85",
        "第一乐章，柔板转中板 Adagio - Moderato",
        1919,
      ],
    ],
    [
      "Debussy: Clair de Lune",
      "",
      [
        "德彪西",
        "贝加莫组曲",
        "月光",
        "L. 75",
        "第三曲，月光 Clair de lune",
        1890,
      ],
    ],
    [
      "Gymnopédie No. 1",
      HITS,
      ["萨蒂", "裸体歌舞第一首", "吉姆诺佩蒂", "", "", 1888],
    ],
  ])("reads %s", (title, album, expected) => {
    expect(read(title, album)).toEqual(expected);
  });

  it.each([
    [
      'Piano Sonata No. 14, Op. 27 No. 2 "Moonlight: I. Adagio Sostenuto',
      "贝多芬",
    ],
    ["Piano Sonata No.14, Op.27 “Moonlight Sonata” No.2: I. Adagio", "贝多芬"],
    ["Moonlight Sonata (Beethoven)", "贝多芬"],
    ["Goldberg Variations - Aria", "巴赫"],
    ["Canon in D", "帕赫贝尔"],
    ["Swan Lake, Op. 20: Scene", "柴可夫斯基"],
    ["Adagio in G Minor", "阿尔比诺尼"],
  ])("knows %s on a compilation that names nobody", (title, composer) => {
    expect(read(title, "Relaxing Piano")?.[0]).toBe(composer);
  });

  it("puts the number of a famous work in place of a shorter one", () => {
    expect(read("Moonlight Sonata, Op. 27", HITS)?.slice(1, 4)).toEqual([
      "第十四钢琴奏鸣曲",
      "月光",
      "Op. 27 No. 2",
    ]);
  });

  // A wrong composer is worse than none.
  it.each([
    ["Adagio Sostenuto", "Piano Dreams"],
    ["Meditation", "Relaxing Music"],
    ["Ritenuto", "Études"],
    ["Symphony in D Major", "C.P.E. Bach: Symphonies"],
    ["Overture", "Music for Glass, Part 1"],
  ])("names nobody for %s", (title, album) => {
    expect(read(title, album)).toBeNull();
  });

  it("points every short name at a work of the list", () => {
    for (const [pattern, composer, number] of ALIASES) {
      expect(
        famousWorks.some(
          (work) => work.composer === composer && work.number === number,
        ),
        String(pattern),
      ).toBe(true);
    }
    expect(
      famousWorks.filter(
        (work) => !composers.some(({ name }) => name === work.composer),
      ),
    ).toEqual([]);
  });

  it("builds the name of a work it does not know", () => {
    expect(
      read(
        "String Quartet No. 15 in A Minor, Op. 132: III. Molto adagio",
        "Beethoven: Late Quartets",
      )?.slice(0, 4),
    ).toEqual(["贝多芬", "第十五弦乐四重奏", "", "Op. 132"]);
  });

  it("chooses between two composers of one album by the track", () => {
    expect(
      read(
        "Violin Concerto in D Minor, Op. 47: I. Allegro moderato",
        "Schoenberg: Violin Concerto - Sibelius: Violin Concerto, Op. 47",
      )?.[0],
    ).toBe("西贝柳斯");
  });

  it.each([
    // Dvořák's symphony is also Op. 95, so the form must match as well.
    ["String Quartet in F Minor, Op. 95", HITS, ""],
    ["千千阙歌", "永远是你的朋友", "陈慧娴"],
    ["", "", ""],
  ])("does not guess: %s", (title, album, artist) => {
    expect(read(title, album, artist)).toBeNull();
  });
});
