"""The scenes and glosses are editorial. Check the spoken excerpts against the local edition."""


def part(name, voice, prompt, choice, source, clips, meaning, *, quote="", verb="问"):
    return dict(name=name, voice=voice, prompt=prompt, choice=choice, source=source,
                clips=clips, meaning=meaning, quote=quote, verb=verb)


LESSONS = [
    {
        "title": "问行", "question": "闻斯行诸？",
        "insight": "子路总抢在别人前面，冉有却容易退缩。公西华听出了矛盾，追问之下，孔子才道出一进一退的用意。",
        "roles": [
            part("子路", 0, "听到一个道理，就该马上去做吗？", "先问父兄", "ly-11-022",
                 [(1, "有父兄在，"), (2, "如之何其闻斯行之？")], "先听听父兄的意见。", quote="闻斯行诸？"),
            part("冉有", 14, "我也听明白了，真的可以去做吗？", "立即去做", "ly-11-022",
                 [(3, "闻斯行之。")], "听到了，就去做。", quote="闻斯行诸？"),
            part("公西华", 15, "同一句话，夫子为何给了相反的答案？", "因人而异", "ly-11-022",
                 [(16, "求也退，故进之；"), (17, "由也兼人，故退之。")],
                 "冉有退缩，就鼓励他。子路冒进，就劝他缓一缓。", quote="赤也惑，敢问。", verb="曰"),
        ],
    },
    {
        "title": "问仁", "question": "何为仁？",
        "insight": "颜渊问到的是如何约束自己，仲弓问到的是如何对待别人。到了樊迟这里，孔子把仁放进了日常起居、办事和交往之中。",
        "roles": [
            part("颜渊", 4, "夫子，修习仁德，该从哪里做起？", "克己守礼", "ly-12-001",
                 [(5, "克己复礼为仁。")], "约束自己，使言行合乎礼。"),
            part("仲弓", 6, "与人相处时，怎样才算有仁心？", "推己及人", "ly-12-002",
                 [(8, "己所不欲，"), (9, "勿施于人。")], "自己不愿承受的，也别强加给别人。"),
            part("樊迟", 7, "平日里，怎样把仁落到实处？", "恭敬尽心", "ly-13-019",
                 [(18, "居处恭，"), (19, "执事敬，与人忠。")], "平日恭谨，做事认真，待人尽心。"),
        ],
    },
    {
        "title": "问孝", "question": "何为孝？",
        "insight": "子游问供养，孔子谈敬意。子夏听到一句「色难」，提醒人留意与父母相处时的神色。孟武伯听到的则是父母对孩子健康的牵挂。",
        "roles": [
            part("子游", 10, "让父母衣食无忧，就算尽孝了吗？", "心存敬意", "ly-02-007",
                 [(11, "不敬，"), (12, "何以别乎？")], "供养父母，还要心存敬意。"),
            part("子夏", 20, "家里的活我都做了，这就够了吗？", "和颜悦色", "ly-02-008",
                 [(13, "色难。")], "对父母始终和颜悦色，很难做到。"),
            part("孟武伯", 21, "夫子，为人子女，怎样才算孝顺？", "少添忧虑", "ly-02-006",
                 [(22, "父母唯其疾之忧。")], "爱惜自己，别让父母为你的健康担心。"),
        ],
    },
    {
        "title": "问政", "question": "何以为政？",
        "insight": "子贡连问两次，逼近为政的底线。子张关心在位的人怎样做事。面对执政的季康子，孔子把问题转回了他自己身上。",
        "roles": [
            part("子贡", 23, "若不得已要舍弃，什么最不能丢？", "取信于民", "ly-12-007",
                 [(24, "自古皆有死，"), (25, "民无信不立。")], "百姓失去信任，治理就失去了根基。"),
            part("子张", 26, "担起一方事务，该怎样尽职？", "勤勉尽忠", "ly-12-014",
                 [(27, "居之无倦，"), (28, "行之以忠。")], "在位不懈怠，做事尽心尽力。"),
            part("季康子", 29, "我执掌政事，怎样让人行得正？", "以身作则", "ly-12-017",
                 [(30, "子帅以正，"), (31, "孰敢不正？")], "自己先做表率，才能带动别人。"),
        ],
    },
    {
        "title": "问君子", "question": "何为君子？",
        "insight": "子贡听到的是说和做的次序。司马牛追问何以不忧不惧，答案落在问心无愧。子路又问了两次「如斯而已乎」，孔子从修己讲到了安百姓。",
        "roles": [
            part("司马牛", 32, "君子为什么能不忧不惧呢？", "问心无愧", "ly-12-004",
                 [(33, "内省不疚，"), (34, "夫何忧何惧？")], "反省自己，问心无愧，还有什么可怕？"),
            part("子贡", 35, "夫子，怎样才能称得上君子？", "先做后说", "ly-02-013",
                 [(36, "先行其言而后从之。")], "先把要说的事做到，再说出来。"),
            part("子路", 37, "君子修好自己，做到这一步就够了？", "使人安定", "ly-14-042",
                 [(38, "修己以安人。")], "修养自身，让身边的人也安定下来。"),
        ],
    },
]


def build_lessons(by_id):
    result = []
    for lesson in LESSONS:
        roles = []
        for role in lesson["roles"]:
            source = by_id[role["source"]]
            text = "".join(line for _, line in role["clips"])
            _, mark, rest = source["text"].partition(role["name"] + role["verb"])
            before, answer, _ = rest.partition(text)
            if not mark or not answer or role["quote"] not in before:
                raise ValueError(f"原文与音频不符 {source['id']}")
            roles.append({**role, "source": source, "line": role["quote"] or role["prompt"]})
        result.append({**lesson, "roles": roles})
    return result


# Additional anchors for questions about study, friendship and everyday decisions.
EXCERPTS = {
    "ly-01-001": "人不知而不愠，不亦君子乎？",
    "ly-02-011": "温故而知新，可以为师矣。",
    "ly-02-015": "学而不思则罔，思而不学则殆。",
    "ly-02-017": "知之为知之，不知为不知，是知也。",
    "ly-04-017": "见贤思齐焉，见不贤而内自省也。",
    "ly-05-015": "敏而好学，不耻下问，",
    "ly-06-020": "知之者不如好之者；好之者不如乐之者。",
    "ly-07-022": "三人行，必有我师焉。",
    "ly-09-019": "譬如为山，未成一篑，止，吾止也；",
    "ly-12-023": "忠告而善道之，不可则止，毋自辱焉。",
    "ly-13-017": "欲速则不达，见小利则大事不成。",
    "ly-13-023": "君子和而不同，小人同而不和。",
    "ly-15-010": "工欲善其事，必先利其器。",
    "ly-15-030": "过而不改，是谓过矣。",
}


def reading_list(lessons, by_id):
    # Models only choose an index. The server supplies the actual passage and quote.
    readings = [(r["source"], "".join(s for _, s in r["clips"]))
                for lesson in lessons for r in lesson["roles"]]
    readings.extend((by_id[key], quote) for key, quote in EXCERPTS.items())
    for source, quote in readings:
        if quote not in source["text"]:
            raise ValueError(f"引文与底本不符 {source['id']}")
    return readings
