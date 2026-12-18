// 英语内容：一年级 20 节点 + 二年级 24 节点。
// 背景：校内一年级起步 + 英孚校外 D 级已学完，难度不压到校内二年级以下。
// 复用 src/english.mjs 的单词数据（createWordPlan），其余主题词在此补充。
import { node, q, sample } from './util.mjs';
import { createWordPlan } from '../english.mjs';

const PLAN = Object.fromEntries(createWordPlan().map((l) => [l.id, l.words]));
const COLORS = PLAN['word-colors'];
const CLOTHES = PLAN['word-clothes'];
const STATIONERY = PLAN['word-stationery'];
const MONTHS = PLAN['word-months'];
const SPORTS = PLAN['word-sports'];
const SEASONS = PLAN['word-seasons'];
const WEATHER = PLAN['word-weather'];
const ANIMALS = PLAN['word-animals'];

// 补充主题词 [英文, 中文]
const NUMBERS = [
  ['one', '一'], ['two', '二'], ['three', '三'], ['four', '四'], ['five', '五'],
  ['six', '六'], ['seven', '七'], ['eight', '八'], ['nine', '九'], ['ten', '十'],
  ['eleven', '十一'], ['twelve', '十二'], ['thirteen', '十三'], ['fourteen', '十四'],
  ['fifteen', '十五'], ['sixteen', '十六'], ['seventeen', '十七'], ['eighteen', '十八'],
  ['nineteen', '十九'], ['twenty', '二十'],
];
const BODY = [
  ['head', '头'], ['eye', '眼睛'], ['ear', '耳朵'], ['nose', '鼻子'], ['mouth', '嘴巴'],
  ['hair', '头发'], ['hand', '手'], ['arm', '手臂'], ['leg', '腿'], ['foot', '脚'],
  ['face', '脸'], ['neck', '脖子'],
];
const FOOD = [
  ['apple', '苹果'], ['banana', '香蕉'], ['bread', '面包'], ['milk', '牛奶'], ['egg', '鸡蛋'],
  ['rice', '米饭'], ['cake', '蛋糕'], ['juice', '果汁'], ['water', '水'], ['fish', '鱼肉'],
  ['chicken', '鸡肉'], ['noodles', '面条'],
];
const FAMILY = [
  ['mother', '妈妈'], ['father', '爸爸'], ['sister', '姐妹'], ['brother', '兄弟'],
  ['baby', '宝宝'], ['grandma', '奶奶/外婆'], ['grandpa', '爷爷/外公'], ['uncle', '叔叔/舅舅'],
  ['aunt', '阿姨/姑姑'], ['cousin', '表亲/堂亲'], ['family', '家人'], ['friend', '朋友'],
];
const PLACES = [
  ['school', '学校'], ['hospital', '医院'], ['park', '公园'], ['zoo', '动物园'],
  ['library', '图书馆'], ['supermarket', '超市'], ['cinema', '电影院'], ['farm', '农场'],
  ['beach', '海滩'], ['station', '车站'], ['restaurant', '餐馆'], ['home', '家'],
];
const JOBS = [
  ['teacher', '老师'], ['doctor', '医生'], ['nurse', '护士'], ['farmer', '农民'],
  ['driver', '司机'], ['cook', '厨师'], ['singer', '歌手'], ['police officer', '警察'],
  ['firefighter', '消防员'], ['artist', '艺术家'], ['student', '学生'], ['worker', '工人'],
];
const WEEKDAYS = [
  ['Monday', '星期一'], ['Tuesday', '星期二'], ['Wednesday', '星期三'], ['Thursday', '星期四'],
  ['Friday', '星期五'], ['Saturday', '星期六'], ['Sunday', '星期日'],
];

// 单词节点：中英互译 + 听音选词轮换，抽 10 题。
function W(id, grade, section, title, pairs) {
  return node(id, grade, 'english', section, title, (rng) => {
    const chosen = sample(pairs, Math.min(10, pairs.length), rng);
    return chosen.map(([en, zh], i) => {
      const others = pairs.filter(([e, z]) => e !== en && z !== zh);
      const wrongEn = sample(others, 3, rng).map(([e]) => e);
      const wrongZh = sample(others, 3, rng).map(([, z]) => z);
      if (i % 3 === 0) {
        return q(`「${zh}」用英文怎么说？`, en, wrongEn, `「${zh}」的英文是 ${en}，跟我读一读。`, { rng, speak: en, hint: '想一想这个词的第一个字母。' });
      }
      if (i % 3 === 1) {
        return q(`${en} 是什么意思？`, zh, wrongZh, `${en} 的意思是「${zh}」。`, { rng, speak: en, hint: '点一点喇叭听发音，再想意思。' });
      }
      return q('🔊 听一听，选出你听到的单词', en, wrongEn, `你听到的是 ${en}，意思是「${zh}」。`, { rng, speak: en, hint: '仔细听第一个音。' });
    });
  });
}

// 固定题池节点：每题 [prompt, answer, [干扰项], explain, speak?, hint?]
function F(id, grade, section, title, pool) {
  return node(id, grade, 'english', section, title, (rng) =>
    sample(pool, Math.min(10, pool.length), rng).map(([p, a, d, e, s, h]) =>
      q(p, a, d, e, { rng, speak: s || (/^[A-Za-z]/.test(a) ? a : undefined), hint: h })));
}

// 自然拼读 CVC 节点：items 为 [单词, 中文, emoji]
function CVC(id, grade, section, title, items) {
  return node(id, grade, 'english', section, title, (rng) => {
    const chosen = sample(items, Math.min(10, items.length), rng);
    return chosen.map(([word, zh, emoji], i) => {
      const others = items.filter(([w]) => w !== word);
      const wrong = sample(others, 3, rng).map(([w]) => w);
      if (i % 3 === 0) {
        return q(`${emoji} 看图选单词：这是「${zh}」`, word, wrong, `「${zh}」是 ${word}，慢慢拼读：${word.split('').join('-')}。`, { rng, speak: word, hint: '先想第一个字母的发音。' });
      }
      if (i % 3 === 1) {
        return q('🔊 听一听，选出你听到的单词', word, wrong, `你听到的是 ${word}，意思是「${zh}」。`, { rng, speak: word, hint: '注意中间元音的发音。' });
      }
      const vi = word.search(/[aeiou]/);
      const blank = `${word.slice(0, vi)}_${word.slice(vi + 1)}`;
      const vowel = word[vi];
      const wrongVowels = sample(['a', 'e', 'i', 'o', 'u'].filter((v) => v !== vowel), 3, rng);
      return q(`${emoji} 选出缺少的字母：${blank}（${zh}）`, vowel, wrongVowels, `完整单词是 ${word}，中间的元音字母是 ${vowel}。`, { rng, speak: word, hint: '读一读中间的音。' });
    });
  });
}

// 字母大小写节点
function LETTERS(id, grade, section, title, letters, upperToLower) {
  return node(id, grade, 'english', section, title, (rng) =>
    sample(letters, Math.min(10, letters.length), rng).map((L) => {
      const others = letters.filter((x) => x !== L);
      if (upperToLower) {
        return q(`大写字母 ${L} 的小写是哪个？`, L.toLowerCase(),
          sample(others, 3, rng).map((x) => x.toLowerCase()),
          `大写 ${L} 对应的小写是 ${L.toLowerCase()}。`, { rng, speak: L, hint: '想一想字母歌里它排在哪里。' });
      }
      return q(`小写字母 ${L.toLowerCase()} 的大写是哪个？`, L,
        sample(others, 3, rng),
        `小写 ${L.toLowerCase()} 对应的大写是 ${L}。`, { rng, speak: L, hint: '大写字母通常更高、更方正。' });
    }));
}

export const ENGLISH_NODES = [
  // ---------- 一年级（20） ----------
  LETTERS('g1-english-01', 1, '字母', '大小写配对 A–J', 'ABCDEFGHIJ'.split(''), true),
  LETTERS('g1-english-02', 1, '字母', '大小写配对 K–T', 'KLMNOPQRST'.split(''), false),
  F('g1-english-03', 1, '字母', '字母顺序大挑战', [
    ['字母顺序：A B ___ D，缺少哪个？', 'C', ['E', 'F', 'G'], '字母顺序是 A、B、C、D，缺少 C。', 'C'],
    ['字母顺序：E F G ___，下一个是？', 'H', ['I', 'J', 'D'], 'E、F、G 后面是 H。', 'H'],
    ['字母顺序：J K ___ M，缺少哪个？', 'L', ['N', 'I', 'O'], 'J、K、L、M，缺少 L。', 'L'],
    ['字母顺序：P Q R ___，下一个是？', 'S', ['T', 'O', 'U'], 'P、Q、R 后面是 S。', 'S'],
    ['字母顺序：U V ___ X，缺少哪个？', 'W', ['Y', 'T', 'Z'], 'U、V、W、X，缺少 W。', 'W'],
    ['字母顺序：X Y ___，最后一个字母是？', 'Z', ['W', 'A', 'V'], '英文字母最后一个是 Z。', 'Z'],
    ['🔊 听一听，选出你听到的字母', 'B', ['D', 'P', 'E'], '你听到的是字母 B。', 'B'],
    ['🔊 听一听，选出你听到的字母', 'G', ['J', 'C', 'E'], '你听到的是字母 G。', 'G'],
    ['🔊 听一听，选出你听到的字母', 'M', ['N', 'W', 'H'], '你听到的是字母 M。', 'M'],
    ['哪个字母排在字母表的最前面？', 'A', ['B', 'Z', 'M'], '字母表从 A 开始。', 'A'],
  ]),
  F('g1-english-04', 1, '字母', '字母发音：A is for…', [
    ['🍎 A is for ___ .', 'apple', ['banana', 'cat', 'dog'], 'apple（苹果）以字母 A 的发音开头。', 'A is for apple.'],
    ['🐱 C is for ___ .', 'cat', ['pig', 'bed', 'sun'], 'cat（猫）以字母 C 的发音开头。', 'C is for cat.'],
    ['🐶 D is for ___ .', 'dog', ['fish', 'egg', 'hat'], 'dog（狗）以字母 D 的发音开头。', 'D is for dog.'],
    ['🐟 F is for ___ .', 'fish', ['bird', 'cake', 'milk'], 'fish（鱼）以字母 F 的发音开头。', 'F is for fish.'],
    ['🎩 H is for ___ .', 'hat', ['pen', 'cup', 'box'], 'hat（帽子）以字母 H 的发音开头。', 'H is for hat.'],
    ['🥛 M is for ___ .', 'milk', ['rice', 'nose', 'leg'], 'milk（牛奶）以字母 M 的发音开头。', 'M is for milk.'],
    ['☀️ S is for ___ .', 'sun', ['moon', 'tree', 'rain'], 'sun（太阳）以字母 S 的发音开头。', 'S is for sun.'],
    ['🌳 T is for ___ .', 'tree', ['flower', 'grass', 'leaf'], 'tree（树）以字母 T 的发音开头。', 'T is for tree.'],
    ['🦓 Z is for ___ .', 'zebra', ['lion', 'tiger', 'monkey'], 'zebra（斑马）以字母 Z 的发音开头。', 'Z is for zebra.'],
    ['🐷 P is for ___ .', 'pig', ['cow', 'duck', 'sheep'], 'pig（猪）以字母 P 的发音开头。', 'P is for pig.'],
  ]),
  CVC('g1-english-05', 1, '自然拼读', '短元音 a：cat 家族', [
    ['cat', '猫', '🐱'], ['hat', '帽子', '🎩'], ['bag', '包', '🎒'], ['map', '地图', '🗺️'],
    ['bat', '蝙蝠', '🦇'], ['sad', '难过的', '😢'], ['jam', '果酱', '🍓'], ['fan', '扇子', '🪭'],
    ['cap', '鸭舌帽', '🧢'], ['dad', '爸爸', '👨'], ['rat', '老鼠', '🐭'], ['van', '面包车', '🚐'],
  ]),
  CVC('g1-english-06', 1, '自然拼读', '短元音 e 和 i', [
    ['bed', '床', '🛏️'], ['pig', '猪', '🐷'], ['egg', '鸡蛋', '🥚'], ['fish', '鱼', '🐟'],
    ['pen', '钢笔', '🖊️'], ['big', '大的', '🐘'], ['red', '红色', '🔴'], ['sit', '坐', '🪑'],
    ['hen', '母鸡', '🐔'], ['milk', '牛奶', '🥛'], ['leg', '腿', '🦵'], ['pin', '别针', '📌'],
  ]),
  CVC('g1-english-07', 1, '自然拼读', '短元音 o 和 u', [
    ['dog', '狗', '🐶'], ['sun', '太阳', '☀️'], ['box', '盒子', '📦'], ['cup', '杯子', '☕'],
    ['hot', '热的', '🔥'], ['bus', '公共汽车', '🚌'], ['top', '陀螺', '🌀'], ['run', '跑', '🏃'],
    ['fox', '狐狸', '🦊'], ['bug', '小虫子', '🐛'], ['mop', '拖把', '🧹'], ['nut', '坚果', '🥜'],
  ]),
  F('g1-english-08', 1, '自然拼读', '听音选词 CVC', [
    ['🔊 听一听，选出你听到的单词', 'cat', ['cap', 'can', 'cab'], '你听到的是 cat（猫），结尾是 t 的音。', 'cat'],
    ['🔊 听一听，选出你听到的单词', 'pig', ['big', 'dig', 'wig'], '你听到的是 pig（猪），开头是 p 的音。', 'pig'],
    ['🔊 听一听，选出你听到的单词', 'bed', ['bad', 'bud', 'bid'], '你听到的是 bed（床），中间是短元音 e。', 'bed'],
    ['🔊 听一听，选出你听到的单词', 'dog', ['dig', 'dug', 'log'], '你听到的是 dog（狗），中间是短元音 o。', 'dog'],
    ['🔊 听一听，选出你听到的单词', 'sun', ['son', 'run', 'fun'], '你听到的是 sun（太阳），开头是 s 的音。', 'sun'],
    ['🔊 听一听，选出你听到的单词', 'hat', ['hot', 'hit', 'hut'], '你听到的是 hat（帽子），中间是短元音 a。', 'hat'],
    ['🔊 听一听，选出你听到的单词', 'fish', ['dish', 'wish', 'fist'], '你听到的是 fish（鱼），结尾是 sh 的音。', 'fish'],
    ['🔊 听一听，选出你听到的单词', 'cup', ['cap', 'cop', 'cub'], '你听到的是 cup（杯子），中间是短元音 u。', 'cup'],
    ['🔊 听一听，选出你听到的单词', 'pen', ['pan', 'pin', 'ten'], '你听到的是 pen（钢笔），中间是短元音 e。', 'pen'],
    ['🔊 听一听，选出你听到的单词', 'bus', ['but', 'bug', 'bun'], '你听到的是 bus（公共汽车），结尾是 s 的音。', 'bus'],
  ]),
  W('g1-english-09', 1, '主题单词', '颜色 colors', COLORS),
  W('g1-english-10', 1, '主题单词', '数字 one 到 twenty', NUMBERS),
  W('g1-english-11', 1, '主题单词', '动物 animals', ANIMALS),
  W('g1-english-12', 1, '主题单词', '文具 stationery', STATIONERY),
  W('g1-english-13', 1, '主题单词', '身体 body', BODY),
  W('g1-english-14', 1, '主题单词', '食物 food', FOOD),
  W('g1-english-15', 1, '主题单词', '家庭 family', FAMILY),
  F('g1-english-16', 1, '日常句型', '打招呼和介绍自己', [
    ['早上见到老师，你说：___ !', 'Good morning', ['Good night', 'Goodbye', 'Thank you'], '早上打招呼说 Good morning（早上好）。', 'Good morning!'],
    ['别人问 “How are you?”，你可以回答：', "I'm fine, thank you.", ["I'm seven.", 'My name is Zoe.', 'It is a cat.'], 'How are you? 问的是你好吗，回答 I\'m fine, thank you.（我很好，谢谢）。', "I'm fine, thank you."],
    ['介绍自己的名字，你说：___ Zoe.', 'My name is', ['I am a', 'This is my', 'She is'], 'My name is Zoe. 意思是「我的名字是 Zoe」。', 'My name is Zoe.'],
    ['问别人的名字，你说：', "What's your name?", ['How old are you?', 'Where are you?', 'What is this?'], 'What\'s your name? 是问「你叫什么名字？」', "What's your name?"],
    ['问年龄，你说：', 'How old are you?', ["What's your name?", 'How are you?', 'Who is she?'], 'How old are you? 是问「你几岁了？」', 'How old are you?'],
    ['别人帮了你，你说：', 'Thank you.', ['Sorry.', 'Hello.', 'Goodbye.'], '得到帮助要说 Thank you.（谢谢你）。', 'Thank you.'],
    ['不小心撞到别人，你说：', "I'm sorry.", ['Thank you.', 'Good morning.', 'See you.'], '道歉时说 I\'m sorry.（对不起）。', "I'm sorry."],
    ['放学回家和老师告别，你说：', 'Goodbye, teacher.', ['Hello, teacher.', 'Good morning, teacher.', 'Thank you, teacher.'], '告别时说 Goodbye（再见）。', 'Goodbye, teacher.'],
    ['晚上睡觉前，你说：', 'Good night.', ['Good morning.', 'Good afternoon.', 'Hello.'], '晚上睡觉前说 Good night.（晚安）。', 'Good night.'],
    ['🔊 听一听，选出你听到的句子', 'Nice to meet you.', ['Nice to see you tomorrow.', 'How old are you?', 'What is your name?'], '你听到的是 Nice to meet you.（很高兴见到你）。', 'Nice to meet you.'],
  ]),
  F('g1-english-17', 1, '日常句型', "What's this? 这是什么", [
    ['🍎 — What\'s this? — ___ an apple.', "It's", ['Its', "I'm", 'They are'], '回答单数物品用 It\'s（它是）。', "It's an apple."],
    ['🐱 — What\'s this? — ___ a cat.', "It's", ['She is', 'We are', 'You are'], '指一个动物或物品用 It\'s。', "It's a cat."],
    ['📚 — What are these? — ___ books.', 'They are', ["It's", 'He is', 'I am'], 'these 是复数，回答用 They are（它们是）。', 'They are books.'],
    ['✏️ — Is this a pencil? — Yes, ___ .', 'it is', ['it isn\'t', 'they are', 'I am'], '肯定回答：Yes, it is.（是的，它是。）', 'Yes, it is.'],
    ['🖊️ — Is this a ruler?（这是一支钢笔）— No, ___ .', "it isn't", ['it is', 'they aren\'t', 'she is'], '否定回答：No, it isn\'t.（不，它不是。）', "No, it isn't."],
    ['🎒 指着书包介绍：___ my bag.', 'This is', ['These are', 'Those are', 'They is'], '介绍身边的一个东西用 This is（这是）。', 'This is my bag.'],
    ['👧 介绍朋友：___ my friend, Lily.', 'This is', ['These are', 'It are', 'They is'], '介绍一个人用 This is my friend.（这是我的朋友）。', 'This is my friend, Lily.'],
    ['🔊 听一听，选出你听到的句子', "What's this?", ["What's that?", "Who's this?", "Where's this?"], '你听到的是 What\'s this?（这是什么？）', "What's this?"],
    ['— ___ is she? — She is my sister.', 'Who', ['What', 'Where', 'How'], '问「她是谁」用 Who。', 'Who is she?'],
    ['— ___ is the book? — It\'s on the desk.', 'Where', ['Who', 'What', 'How old'], '问「在哪里」用 Where。', 'Where is the book?'],
  ]),
  F('g1-english-18', 1, '日常句型', 'I like… 我喜欢', [
    ['🍎 I ___ apples.', 'like', ['likes', 'liking', 'is like'], '主语是 I，动词用原形 like。', 'I like apples.'],
    ['🍌 She ___ bananas.', 'likes', ['like', 'liking', 'is like'], '主语是 she（第三人称单数），like 要加 s 变成 likes。', 'She likes bananas.'],
    ['⚽ He ___ football.', 'likes', ['like', 'liking', 'are like'], '主语是 he，动词用 likes。', 'He likes football.'],
    ['🐱 They ___ cats.', 'like', ['likes', 'liking', 'is likes'], '主语是 they（复数），动词用原形 like。', 'They like cats.'],
    ['🥛 — Do you like milk? — Yes, I ___ .', 'do', ['does', 'am', 'is'], 'Do you…? 的肯定回答是 Yes, I do.', 'Yes, I do.'],
    ['🍰 — Does he like cake? — No, he ___ .', "doesn't", ["don't", 'isn\'t', 'aren\'t'], 'Does he…? 的否定回答是 No, he doesn\'t.', "No, he doesn't."],
    ['🎵 I like ___ .（我喜欢音乐）', 'music', ['musics', 'a music', 'musical'], 'music（音乐）是不可数名词，不加 s、不用 a。', 'I like music.'],
    ['🐶 I ___ like dogs.（我不喜欢狗）', "don't", ["doesn't", 'isn\'t', 'aren\'t'], 'I 的否定用 don\'t：I don\'t like dogs.', "I don't like dogs."],
    ['🔊 听一听，选出你听到的句子', 'I like swimming.', ['I like singing.', 'I like drawing.', 'I like dancing.'], '你听到的是 I like swimming.（我喜欢游泳）。', 'I like swimming.'],
    ['— What do you like? — I like ___ .（我喜欢兔子）', 'rabbits', ['rabbit', 'a rabbits', 'rabbitses'], 'like 后面接复数名词 rabbits 表示一类动物。', 'I like rabbits.'],
  ]),
  F('g1-english-19', 1, '听力', '听音选词大挑战', [
    ['🔊 听一听，选出你听到的单词', 'elephant', ['giraffe', 'monkey', 'tiger'], '你听到的是 elephant（大象）。', 'elephant'],
    ['🔊 听一听，选出你听到的单词', 'banana', ['apple', 'orange', 'grape'], '你听到的是 banana（香蕉）。', 'banana'],
    ['🔊 听一听，选出你听到的单词', 'purple', ['pink', 'brown', 'green'], '你听到的是 purple（紫色）。', 'purple'],
    ['🔊 听一听，选出你听到的单词', 'teacher', ['doctor', 'farmer', 'driver'], '你听到的是 teacher（老师）。', 'teacher'],
    ['🔊 听一听，选出你听到的单词', 'thirteen', ['thirty', 'three', 'fifteen'], '你听到的是 thirteen（十三），注意和 thirty（三十）区别。', 'thirteen'],
    ['🔊 听一听，选出你听到的单词', 'umbrella', ['elephant', 'orange', 'apple'], '你听到的是 umbrella（雨伞）。', 'umbrella'],
    ['🔊 听一听，选出你听到的句子', 'I can swim.', ['I can sing.', 'I can jump.', 'I can run.'], '你听到的是 I can swim.（我会游泳）。', 'I can swim.'],
    ['🔊 听一听，选出你听到的句子', 'She is my mother.', ['She is my sister.', 'He is my father.', 'She is my teacher.'], '你听到的是 She is my mother.（她是我的妈妈）。', 'She is my mother.'],
    ['🔊 听一听，选出你听到的单词', 'pencil case', ['pencil', 'ruler', 'eraser'], '你听到的是 pencil case（铅笔盒）。', 'pencil case'],
    ['🔊 听一听，选出你听到的句子', 'The cat is under the desk.', ['The cat is on the desk.', 'The dog is under the desk.', 'The cat is in the bag.'], '你听到的是 The cat is under the desk.（猫在书桌下面）。', 'The cat is under the desk.'],
  ]),
  F('g1-english-20', 1, '综合', '一年级英语综合挑战', [
    ['🌈 red 和 yellow 混在一起，会变成什么颜色？（用英文回答）', 'orange', ['green', 'purple', 'pink'], '红色加黄色变成橙色 orange。', 'orange'],
    ['🔢 five + three = ___（用英文回答）', 'eight', ['seven', 'nine', 'six'], '5 加 3 等于 8，英文是 eight。', 'eight'],
    ['🐘 哪个单词是「大象」？', 'elephant', ['giraffe', 'crocodile', 'dinosaur'], 'elephant 是大象。', 'elephant'],
    ['👀 We see with our ___ .（我们用___看东西）', 'eyes', ['ears', 'nose', 'mouth'], '我们用眼睛 eyes 看东西。', 'We see with our eyes.'],
    ['👂 We hear with our ___ .（我们用___听声音）', 'ears', ['eyes', 'hands', 'feet'], '我们用耳朵 ears 听声音。', 'We hear with our ears.'],
    ['🍎 — How many apples? — ___ apples.（图中有 6 个苹果 🍎🍎🍎🍎🍎🍎）', 'Six', ['Five', 'Seven', 'Four'], '数一数有 6 个苹果，英文是 six。', 'Six apples.'],
    ['🎂 — Happy birthday! — ___ !', 'Thank you', ['Goodbye', 'Sorry', 'Good night'], '别人祝你生日快乐，要说 Thank you（谢谢）。', 'Thank you!'],
    ['🐰 A rabbit can ___ .（兔子会___）', 'jump', ['fly', 'read', 'drive'], '兔子会跳 jump。', 'A rabbit can jump.'],
    ['🐦 A bird can ___ .（鸟会___）', 'fly', ['read', 'write', 'drive'], '鸟会飞 fly。', 'A bird can fly.'],
    ['📖 I read a ___ .（我读一本书）', 'book', ['pen', 'ruler', 'bag'], '读的是 book（书）。', 'I read a book.'],
  ]),
  // ---------- 二年级（24） ----------
  F('g2-english-01', 2, '自然拼读', '长元音 magic e：a_e', [
    ['🍰 选出缺少的字母：c_ke（蛋糕）', 'a', ['e', 'i', 'o'], 'cake 中间是 a，结尾 e 不发音但让 a 读长音，这就是 magic e。', 'cake'],
    ['🐍 snake 的意思是？', '蛇', ['蜗牛', '蜘蛛', '青蛙'], 'snake 是蛇，a_e 让 a 读 /eɪ/。', 'snake'],
    ['🔊 听一听，选出你听到的单词', 'cake', ['cap', 'cat', 'can'], '你听到的是 cake（蛋糕），a 读长音，和 cap 的短音不同。', 'cake'],
    ['🔊 听一听，选出你听到的单词', 'name', ['nap', 'map', 'man'], '你听到的是 name（名字）。', 'name'],
    ['🎮 game 的意思是？', '游戏', ['花园', '大门', '葡萄'], 'game 是游戏。', 'game'],
    ['选出读音中 a 是长音的单词', 'plane', ['plan', 'flat', 'bag'], 'plane（飞机）有 magic e，a 读长音；其他词的 a 是短音。', 'plane'],
    ['🍇 选出缺少的字母：gr_pe（葡萄）', 'a', ['e', 'i', 'u'], 'grape（葡萄）中间是 a。', 'grape'],
    ['🏠 My ___ is near the school.（我家在学校附近）', 'home', ['hose', 'ham', 'hat'], 'home 是家；注意 hose 是软管，意思不对。', 'My home is near the school.'],
    ['🔊 听一听，选出你听到的单词', 'lake', ['late', 'lack', 'lamp'], '你听到的是 lake（湖）。', 'lake'],
    ['📄 paper 和 cake 里，哪个字母组合让 a 读长音？', 'a_e（magic e）', ['短元音 a', 'sh', 'ch'], 'cake 里 a 和结尾 e 组成 magic e，让 a 读长音。', 'cake'],
  ]),
  F('g2-english-02', 2, '自然拼读', '长元音 magic e：i_e 和 o_e', [
    ['🚲 bike 的意思是？', '自行车', ['公共汽车', '飞机', '小船'], 'bike 是自行车，i_e 让 i 读长音。', 'bike'],
    ['🔊 听一听，选出你听到的单词', 'kite', ['kit', 'cat', 'cute'], '你听到的是 kite（风筝）。', 'kite'],
    ['🏠 home 的意思是？', '家', ['学校', '公园', '商店'], 'home 是家，o_e 让 o 读长音。', 'home'],
    ['👃 选出缺少的字母：n_se（鼻子）', 'o', ['a', 'i', 'u'], 'nose（鼻子）中间是 o。', 'nose'],
    ['⏰ What ___ is it?（几点了？）', 'time', ['name', 'game', 'home'], '问时间说 What time is it?', 'What time is it?'],
    ['🔊 听一听，选出你听到的单词', 'rose', ['rice', 'race', 'lose'], '你听到的是 rose（玫瑰）。', 'rose'],
    ['😊 smile 的意思是？', '微笑', ['睡觉', '唱歌', '游泳'], 'smile 是微笑。', 'smile'],
    ['选出读音中 i 是长音的单词', 'five', ['fish', 'big', 'sit'], 'five（五）有 magic e，i 读长音；其他词的 i 是短音。', 'five'],
    ['🦴 The dog likes a ___ .（狗喜欢骨头）', 'bone', ['book', 'ball', 'banana'], 'bone 是骨头。', 'The dog likes a bone.'],
    ['✍️ write 的意思是？', '写', ['读', '画', '听'], 'write 是写，w 不发音。', 'write'],
  ]),
  F('g2-english-03', 2, '自然拼读', '辅音组合 sh', [
    ['🐟 fish 结尾的 sh 读什么音？', '/ʃ/（像“嘘”）', ['/s/', '/tʃ/', '/k/'], 'sh 组合读 /ʃ/，像让人安静时发的“嘘”。', 'fish'],
    ['👟 选出缺少的字母组合：_oes（鞋子）', 'sh', ['ch', 'th', 'wh'], 'shoes（鞋子）开头是 sh。', 'shoes'],
    ['🔊 听一听，选出你听到的单词', 'ship', ['chip', 'sip', 'sleep'], '你听到的是 ship（轮船），开头是 sh 的音。', 'ship'],
    ['🐑 sheep 的意思是？', '绵羊', ['山羊', '马', '牛'], 'sheep 是绵羊。', 'sheep'],
    ['🛒 shop 的意思是？', '商店', ['学校', '医院', '公园'], 'shop 是商店。', 'shop'],
    ['选出含有 sh 的单词', 'wash', ['watch', 'both', 'back'], 'wash（洗）含有 sh；watch 含 ch，both 含 th。', 'wash'],
    ['🚿 I ___ my hands before dinner.（晚饭前我洗手）', 'wash', ['watch', 'wish', 'walk'], 'wash my hands 是洗手。', 'I wash my hands.'],
    ['🔊 听一听，选出你听到的单词', 'shark', ['park', 'dark', 'start'], '你听到的是 shark（鲨鱼）。', 'shark'],
    ['👕 shirt 的意思是？', '衬衫', ['短裙', '外套', '帽子'], 'shirt 是衬衫，开头是 sh。', 'shirt'],
    ['🍤 shrimp 的意思是？', '虾', ['螃蟹', '鱼', '贝壳'], 'shrimp 是虾，开头是 shr。', 'shrimp'],
  ]),
  F('g2-english-04', 2, '自然拼读', '辅音组合 ch', [
    ['🐔 chicken 的意思是？', '鸡', ['鸭子', '鸟', '鸡蛋'], 'chicken 是鸡，开头 ch 读 /tʃ/。', 'chicken'],
    ['🪑 选出缺少的字母组合：_air（椅子）', 'ch', ['sh', 'th', 'wh'], 'chair（椅子）开头是 ch。', 'chair'],
    ['🔊 听一听，选出你听到的单词', 'cheese', ['sheep', 'chase', 'please'], '你听到的是 cheese（奶酪）。', 'cheese'],
    ['🍒 cherry 的意思是？', '樱桃', ['草莓', '葡萄', '桃子'], 'cherry 是樱桃。', 'cherry'],
    ['🏫 school 里的 ch 读什么音？', '/k/', ['/tʃ/', '/ʃ/', '/s/'], 'school 里的 ch 读 /k/，和 chicken 里的 ch 不一样，要特别记。', 'school'],
    ['👩‍🏫 teacher 结尾的 ch 读什么音？', '/tʃ/', ['/k/', '/ʃ/', '/θ/'], 'teacher（老师）里的 ch 读 /tʃ/。', 'teacher'],
    ['🍫 I like ___ .（我喜欢巧克力）', 'chocolate', ['cheese', 'chicken', 'cherry'], 'chocolate 是巧克力。', 'I like chocolate.'],
    ['🔊 听一听，选出你听到的单词', 'lunch', ['much', 'torch', 'bench'], '你听到的是 lunch（午餐）。', 'lunch'],
    ['⌚ watch 的意思是？', '手表/观看', ['水', '墙', '钱包'], 'watch 可以是手表，也可以是观看。', 'watch'],
    ['选出含有 ch 且读 /tʃ/ 的单词', 'chin', ['school', 'ship', 'fish'], 'chin（下巴）里的 ch 读 /tʃ/；school 里的 ch 读 /k/。', 'chin'],
  ]),
  F('g2-english-05', 2, '自然拼读', '辅音组合 th', [
    ['👍 thumb 的意思是？', '大拇指', ['手指', '脚趾', '手掌'], 'thumb 是大拇指，th 读 /θ/，b 不发音。', 'thumb'],
    ['🦷 选出缺少的字母组合：too_（牙齿）', 'th', ['sh', 'ch', 'ck'], 'tooth（牙齿）结尾是 th。', 'tooth'],
    ['🔊 听一听，选出你听到的单词', 'three', ['tree', 'free', 'see'], '你听到的是 three（三），开头是 th 的音。', 'three'],
    ['👩 mother 里的 th 读什么音？', '/ð/（舌尖轻咬，声带振动）', ['/θ/（只出气）', '/s/', '/t/'], 'mother 里的 th 读 /ð/，和 three 里的 /θ/ 不同。', 'mother'],
    ['🎂 birthday 的意思是？', '生日', ['节日', '星期', '月份'], 'birthday 是生日，中间有 th。', 'birthday'],
    ['🙏 Thank you 里的 th 读什么音？', '/θ/', ['/ð/', '/s/', '/f/'], 'thank 里的 th 读 /θ/，舌尖放在牙齿之间轻轻吹气。', 'Thank you.'],
    ['选出含有 th 的单词', 'bath', ['bass', 'back', 'bank'], 'bath（洗澡）结尾是 th。', 'bath'],
    ['🔊 听一听，选出你听到的句子', 'This is my brother.', ['This is my sister.', 'That is my brother.', 'This is my mother.'], '你听到的是 This is my brother.（这是我的兄弟）。', 'This is my brother.'],
    ['🌍 Earth 的意思是？', '地球', ['太阳', '月亮', '星星'], 'Earth 是地球，结尾是 th。', 'Earth'],
    ['👕 cloth 和 clothes：clothes 的意思是？', '衣服', ['布', '鞋子', '帽子'], 'clothes 是衣服（总称）。', 'clothes'],
  ]),
  F('g2-english-06', 2, '自然拼读', '拼读综合听音挑战', [
    ['🔊 听一听，选出你听到的单词', 'sheep', ['ship', 'cheap', 'sleep'], '你听到的是 sheep（绵羊），ee 读长音。', 'sheep'],
    ['🔊 听一听，选出你听到的单词', 'chair', ['share', 'hair', 'care'], '你听到的是 chair（椅子），开头是 ch。', 'chair'],
    ['🔊 听一听，选出你听到的单词', 'thumb', ['jump', 'come', 'some'], '你听到的是 thumb（大拇指）。', 'thumb'],
    ['🔊 听一听，选出你听到的单词', 'train', ['rain', 'tree', 'three'], '你听到的是 train（火车），ai 读 /eɪ/。', 'train'],
    ['🔊 听一听，选出你听到的单词', 'boat', ['coat', 'goat', 'boot'], '你听到的是 boat（小船），oa 读长音 o。', 'boat'],
    ['🌧️ rain 里的 ai 读什么音？', '/eɪ/', ['/aɪ/', '/iː/', '/əʊ/'], 'rain（雨）里的 ai 读 /eɪ/。', 'rain'],
    ['🌳 tree 里的 ee 读什么音？', '/iː/', ['/e/', '/aɪ/', '/uː/'], 'tree（树）里的 ee 读长音 /iː/。', 'tree'],
    ['🌙 moon 里的 oo 读什么音？', '/uː/', ['/ʊ/', '/əʊ/', '/ɔː/'], 'moon（月亮）里的 oo 读长音 /uː/。', 'moon'],
    ['📚 book 里的 oo 读什么音？', '/ʊ/（短音）', ['/uː/（长音）', '/əʊ/', '/aʊ/'], 'book（书）里的 oo 读短音 /ʊ/，和 moon 不同。', 'book'],
    ['🔊 听一听，选出你听到的句子', 'The ship is on the sea.', ['The sheep is on the sea.', 'The ship is in the zoo.', 'The fish is on the sea.'], '你听到的是 The ship is on the sea.（轮船在海上）。', 'The ship is on the sea.'],
  ]),
  W('g2-english-07', 2, '主题单词', '天气 weather', WEATHER),
  W('g2-english-08', 2, '主题单词', '季节和月份', [...SEASONS, ...MONTHS]),
  W('g2-english-09', 2, '主题单词', '星期和月份挑战', [...WEEKDAYS, ...MONTHS]),
  W('g2-english-10', 2, '主题单词', '运动 sports', SPORTS),
  W('g2-english-11', 2, '主题单词', '服饰 clothes', CLOTHES),
  W('g2-english-12', 2, '主题单词', '场所 places', PLACES),
  W('g2-english-13', 2, '主题单词', '职业 jobs', JOBS),
  F('g2-english-14', 2, '句型', 'do / does 提问', [
    ['— ___ you like apples? — Yes, I do.', 'Do', ['Does', 'Is', 'Are'], '主语 you 用 Do 提问。', 'Do you like apples?'],
    ['— ___ she like apples? — Yes, she does.', 'Does', ['Do', 'Is', 'Are'], '主语 she 是第三人称单数，用 Does 提问。', 'Does she like apples?'],
    ['— ___ he play football? — No, he doesn\'t.', 'Does', ['Do', 'Is', 'Can'], '主语 he 用 Does 提问，否定回答 doesn\'t。', 'Does he play football?'],
    ['— ___ they go to school by bus? — Yes, they do.', 'Do', ['Does', 'Is', 'Has'], '主语 they 是复数，用 Do 提问。', 'Do they go to school by bus?'],
    ['She ___ like bananas.（她不喜欢香蕉）', "doesn't", ["don't", 'isn\'t', 'aren\'t'], 'she 的否定用 doesn\'t，后面动词用原形 like。', "She doesn't like bananas."],
    ['I ___ like rainy days.（我不喜欢下雨天）', "don't", ["doesn't", 'isn\'t', 'am not'], 'I 的否定用 don\'t。', "I don't like rainy days."],
    ['— Does your mother cook? — Yes, she ___ .', 'does', ['do', 'is', 'cooks'], 'Does 提问，肯定回答 Yes, she does.', 'Yes, she does.'],
    ['选出正确的句子', 'Does he like music?', ['Does he likes music?', 'Do he like music?', 'Does he liking music?'], 'Does 后面动词用原形 like，不能加 s。', 'Does he like music?'],
    ['🔊 听一听，选出你听到的句子', 'Does she swim well?', ['Does she sing well?', 'Do she swim well?', 'Does he swim well?'], '你听到的是 Does she swim well?（她游泳游得好吗？）', 'Does she swim well?'],
    ['— ___ your father drive? — No, he doesn\'t.', 'Does', ['Do', 'Is', 'Are'], 'your father 相当于 he，用 Does 提问。', 'Does your father drive?'],
  ]),
  F('g2-english-15', 2, '句型', 'can 会、能', [
    ['🐦 A bird ___ fly.', 'can', ['cans', 'is can', 'can to'], 'can 后面直接加动词原形 fly。', 'A bird can fly.'],
    ['🐟 A fish ___ fly, but it can swim.', "can't", ['can', 'cans', 'isn\'t can'], '鱼不会飞，用 can\'t（不能）。', "A fish can't fly."],
    ['— Can you swim? — Yes, I ___ .', 'can', ['do', 'am', 'swim'], 'Can you…? 肯定回答 Yes, I can.', 'Yes, I can.'],
    ['— Can he ride a bike? — No, he ___ .', "can't", ["doesn't", 'isn\'t', 'don\'t'], 'Can he…? 否定回答 No, he can\'t.', "No, he can't."],
    ['选出正确的句子', 'She can dance very well.', ['She cans dance very well.', 'She can dances very well.', 'She can to dance very well.'], 'can 后面用动词原形 dance，can 本身不加 s。', 'She can dance very well.'],
    ['🎤 I can ___ English songs.（我会唱英文歌）', 'sing', ['sings', 'singing', 'to sing'], 'can 后面用原形 sing。', 'I can sing English songs.'],
    ['🔊 听一听，选出你听到的句子', "I can't ride a horse.", ["I can ride a horse.", "I can't ride a bike.", "He can't ride a horse."], '你听到的是 I can\'t ride a horse.（我不会骑马）。', "I can't ride a horse."],
    ['— ___ you help me? — Sure!', 'Can', ['Does', 'Is', 'Are'], '请别人帮忙可以说 Can you help me?', 'Can you help me?'],
    ['🐰 A rabbit can jump, ___ it can\'t swim.', 'but', ['and', 'or', 'so'], '前后意思相反，用 but（但是）。', "A rabbit can jump, but it can't swim."],
    ['He can play football ___ basketball.（他会踢足球和打篮球）', 'and', ['but', 'or', 'because'], '连接两个并列的词用 and（和）。', 'He can play football and basketball.'],
  ]),
  F('g2-english-16', 2, '句型', 'there is / there are', [
    ['📚 There ___ a book on the desk.', 'is', ['are', 'am', 'be'], 'a book 是单数，用 there is。', 'There is a book on the desk.'],
    ['📚 There ___ three books on the desk.', 'are', ['is', 'am', 'be'], 'three books 是复数，用 there are。', 'There are three books on the desk.'],
    ['🐱 There ___ a cat under the chair.', 'is', ['are', 'am', 'were'], 'a cat 是单数，用 there is。', 'There is a cat under the chair.'],
    ['🌳 There ___ many trees in the park.', 'are', ['is', 'am', 'be'], 'many trees 是复数，用 there are。', 'There are many trees in the park.'],
    ['— Is there a zoo in your city? — Yes, there ___ .', 'is', ['are', 'am', 'do'], 'Is there…? 肯定回答 Yes, there is.', 'Yes, there is.'],
    ['— Are there any apples? — No, there ___ .', "aren't", ["isn't", 'am not', "don't"], 'Are there…? 否定回答 No, there aren\'t.', "No, there aren't."],
    ['选出正确的句子', 'There is an egg in the box.', ['There are an egg in the box.', 'There is a egg in the box.', 'There are a eggs in the box.'], 'egg 以元音音开头用 an，单数用 there is。', 'There is an egg in the box.'],
    ['🏫 There ___ a library in my school.', 'is', ['are', 'am', 'be'], 'a library 是单数，用 there is。', 'There is a library in my school.'],
    ['🔊 听一听，选出你听到的句子', 'There are two dogs in the garden.', ['There is two dogs in the garden.', 'There are two cats in the garden.', 'There are two dogs in the park.'], '你听到的是 There are two dogs in the garden.（花园里有两只狗）。', 'There are two dogs in the garden.'],
    ['🍎 There is ___ apple and two bananas on the table.', 'an', ['a', 'the', 'some'], 'apple 以元音音开头，前面用 an。', 'There is an apple on the table.'],
  ]),
  F('g2-english-17', 2, '句型', '现在进行时入门', [
    ['🏃 Look! He ___ running.', 'is', ['are', 'am', 'be'], 'he 用 is，is running 表示正在跑。', 'He is running.'],
    ['📖 I ___ reading a book now.', 'am', ['is', 'are', 'be'], 'I 用 am，am reading 表示正在读。', 'I am reading a book now.'],
    ['⚽ They ___ playing football.', 'are', ['is', 'am', 'be'], 'they 是复数，用 are playing。', 'They are playing football.'],
    ['🎤 She is ___ a song.（她正在唱歌）', 'singing', ['sing', 'sings', 'to sing'], 'is 后面用动词 ing 形式 singing。', 'She is singing a song.'],
    ['🏊 We are ___ in the pool.（我们正在游泳）', 'swimming', ['swim', 'swiming', 'swims'], 'swim 变 ing 要双写 m：swimming。', 'We are swimming in the pool.'],
    ['✍️ He is ___ a letter.（他正在写信）', 'writing', ['writeing', 'writes', 'write'], 'write 去掉 e 再加 ing：writing。', 'He is writing a letter.'],
    ['— What are you doing? — I ___ drawing a cat.', 'am', ['is', 'are', 'do'], '回答 I am drawing…（我正在画猫）。', 'I am drawing a cat.'],
    ['🔊 听一听，选出你听到的句子', 'The baby is sleeping.', ['The baby is eating.', 'The baby is crying.', 'The dog is sleeping.'], '你听到的是 The baby is sleeping.（宝宝正在睡觉）。', 'The baby is sleeping.'],
    ['选出正确的句子', 'Look! The cat is climbing the tree.', ['Look! The cat climbing the tree.', 'Look! The cat is climb the tree.', 'Look! The cat are climbing the tree.'], '现在进行时要用 is + 动词 ing：is climbing。', 'The cat is climbing the tree.'],
    ['🌧️ It is ___ now. Take an umbrella!（正在下雨）', 'raining', ['rain', 'rains', 'rainy'], '正在下雨说 It is raining.', 'It is raining now.'],
  ]),
  F('g2-english-18', 2, '句型', 'like / likes 大挑战', [
    ['He ___ playing basketball.', 'likes', ['like', 'liking', 'is like'], 'he 是第三人称单数，用 likes。', 'He likes playing basketball.'],
    ['We ___ reading stories.', 'like', ['likes', 'liking', 'is likes'], 'we 是复数，用 like。', 'We like reading stories.'],
    ['My sister ___ dancing.', 'likes', ['like', 'liking', 'are like'], 'my sister 相当于 she，用 likes。', 'My sister likes dancing.'],
    ['The dogs ___ running in the park.', 'like', ['likes', 'liking', 'is like'], 'the dogs 是复数，用 like。', 'The dogs like running in the park.'],
    ['选出正确的句子', 'She likes apples.', ['She like apples.', 'She likes apple.', 'She is likes apples.'], 'she 用 likes，后面接复数 apples 表示一类。', 'She likes apples.'],
    ['— Does he like swimming? — Yes, he ___ swimming very much.', 'likes', ['like', 'liking', 'is like'], '陈述句里 he 用 likes；只有 Does 提问时才用原形。', 'He likes swimming very much.'],
    ['I like ___ , but my brother likes football.（我喜欢游泳）', 'swimming', ['swim', 'swims', 'to swimming'], 'like 后面可以接动词 ing：like swimming。', 'I like swimming.'],
    ['🔊 听一听，选出你听到的句子', 'She likes drawing pictures.', ['She likes taking pictures.', 'He likes drawing pictures.', 'She likes drawing cats.'], '你听到的是 She likes drawing pictures.（她喜欢画画）。', 'She likes drawing pictures.'],
    ['Tom and Jerry ___ cheese.（汤姆和杰瑞喜欢奶酪）', 'like', ['likes', 'liking', 'is like'], '两个人是复数，用 like。', 'Tom and Jerry like cheese.'],
    ['My mother ___ cooking, and my father likes eating!', 'likes', ['like', 'liking', 'are likes'], 'my mother 相当于 she，用 likes。', 'My mother likes cooking.'],
  ]),
  F('g2-english-19', 2, '拼写', '拼写填空：选字母', [
    ['🍎 选出缺少的字母：_pple（苹果）', 'a', ['e', 'o', 'u'], 'apple（苹果）开头是 a。', 'apple'],
    ['🐘 选出缺少的字母：eleph_nt（大象）', 'a', ['e', 'i', 'o'], 'elephant（大象）中间是 a。', 'elephant'],
    ['🎒 选出缺少的字母：sch_ol（学校）', 'o', ['a', 'e', 'u'], 'school（学校）里是 oo，缺少 o。', 'school'],
    ['🐰 选出缺少的字母：rabb_t（兔子）', 'i', ['a', 'e', 'o'], 'rabbit（兔子）中间是 i。', 'rabbit'],
    ['🍌 选出缺少的字母：ban_na（香蕉）', 'a', ['e', 'i', 'o'], 'banana（香蕉）里有三个 a。', 'banana'],
    ['🦒 选出缺少的字母：giraff_（长颈鹿）', 'e', ['a', 'i', 'y'], 'giraffe（长颈鹿）结尾是 e。', 'giraffe'],
    ['📚 选出缺少的字母：libr_ry（图书馆）', 'a', ['e', 'i', 'o'], 'library（图书馆）中间是 a。', 'library'],
    ['🦋 选出缺少的字母：butterfl_（蝴蝶）', 'y', ['i', 'e', 'a'], 'butterfly（蝴蝶）结尾是 y。', 'butterfly'],
    ['🍓 选出缺少的字母：strawberr_（草莓）', 'y', ['i', 'e', 'a'], 'strawberry（草莓）结尾是 y。', 'strawberry'],
    ['🐧 选出缺少的字母：peng_in（企鹅）', 'u', ['a', 'e', 'o'], 'penguin（企鹅）中间是 u。', 'penguin'],
  ]),
  F('g2-english-20', 2, '拼写', '拼写填空：选单词', [
    ['🐱 c_t（猫）完整单词是？', 'cat', ['cut', 'cot', 'kit'], 'cat 是猫，中间是 a。', 'cat'],
    ['🐶 d_g（狗）完整单词是？', 'dog', ['dig', 'dug', 'dag'], 'dog 是狗，中间是 o。', 'dog'],
    ['🍰 c_ke（蛋糕）完整单词是？', 'cake', ['coke', 'cike', 'ceke'], 'cake 是蛋糕，a_e 是 magic e。', 'cake'],
    ['🚲 b_ke（自行车）完整单词是？', 'bike', ['bake', 'boke', 'beke'], 'bike 是自行车，i_e 是 magic e。', 'bike'],
    ['🐟 f_sh（鱼）完整单词是？', 'fish', ['fash', 'fosh', 'fush'], 'fish 是鱼，中间是 i。', 'fish'],
    ['🌳 tr_e（树）完整单词是？', 'tree', ['trae', 'trie', 'trea'], 'tree 是树，ee 读长音。', 'tree'],
    ['📖 b_ok（书）完整单词是？', 'book', ['baak', 'beek', 'bick'], 'book 是书，oo 读短音。', 'book'],
    ['☀️ s_n（太阳）完整单词是？', 'sun', ['san', 'sin', 'sen'], 'sun 是太阳，中间是 u。', 'sun'],
    ['🦁 l_on（狮子）完整单词是？', 'lion', ['laon', 'leon', 'luon'], 'lion 是狮子。', 'lion'],
    ['🍇 gr_pe（葡萄）完整单词是？', 'grape', ['gripe', 'grope', 'grepe'], 'grape 是葡萄，a_e 是 magic e。', 'grape'],
  ]),
  F('g2-english-21', 2, '对话', '短对话：学校里', [
    ['— Good morning, Miss Li! — ___ , children!', 'Good morning', ['Good night', 'Goodbye', 'Thank you'], '早上老师回应 Good morning。', 'Good morning, children!'],
    ['— May I come in? — ___ , please.', 'Yes, come in', ['No, thank you', 'Goodbye', 'I am fine'], 'May I come in?（我可以进来吗？）同意时说 Yes, come in.', 'Yes, come in, please.'],
    ['— What\'s your favourite subject? — I like ___ .（我喜欢英语）', 'English', ['England', 'Englishes', 'an English'], '学科「英语」是 English。', 'I like English.'],
    ['— How many students are there in your class? — ___ .（有 30 个）', 'Thirty', ['Thirteen', 'Three', 'Third'], '30 是 thirty，注意和 thirteen（13）区别。', 'Thirty.'],
    ['— Whose book is this? — It\'s ___ book.（这是我的书）', 'my', ['me', 'I', 'mine book'], '名词前用 my：my book（我的书）。', "It's my book."],
    ['— Can I use your ruler? — ___ . Here you are.', 'Sure', ['Sorry, I am fine', 'Goodbye', 'No, I can'], '借东西同意时说 Sure. Here you are.（当然，给你。）', 'Sure. Here you are.'],
    ['— What day is it today? — It\'s ___ .（今天星期一）', 'Monday', ['January', 'Morning', 'May'], '问星期用 What day…?，星期一是 Monday。', "It's Monday."],
    ['— What\'s the date today? — It\'s ___ .（今天是 5 月 1 日）', 'May 1st', ['Monday', 'May Monday', '1st Monday'], '日期说 May 1st（5 月 1 日）。', "It's May 1st."],
    ['🔊 听一听，选出你听到的句子', 'Please open your books.', ['Please close your books.', 'Please open your bags.', 'Please read your books.'], '你听到的是 Please open your books.（请打开书）。', 'Please open your books.'],
    ['— Thank you for your help. — ___ .', "You're welcome", ['Thank you too', 'Goodbye', 'I am sorry'], '别人说谢谢，回应 You\'re welcome（不客气）。', "You're welcome."],
  ]),
  F('g2-english-22', 2, '对话', '短对话：生活中', [
    ['— How\'s the weather today? — It\'s ___ .（今天晴天）', 'sunny', ['sun', 'Sunday', 'summer'], '晴天是 sunny。', "It's sunny."],
    ['— What would you like? — I\'d like some ___ .（我想吃面包）', 'bread', ['breads', 'a bread', 'breades'], 'bread 是不可数名词，用 some bread。', "I'd like some bread."],
    ['— How much is the toy? — It\'s ___ yuan.（10 元）', 'ten', ['tenth', 'ten yuanes', 'a ten'], '10 元说 ten yuan。', "It's ten yuan."],
    ['— Where is the park? — It\'s ___ the school.（在学校旁边）', 'next to', ['next', 'near to', 'besides'], 'next to 表示在……旁边。', "It's next to the school."],
    ['— What time do you get up? — I get up at ___ .（7 点）', "seven o'clock", ['seven clock', 'o\'clock seven', 'seven o\'clocks'], '7 点说 seven o\'clock。', "I get up at seven o'clock."],
    ['— Do you go to school by bus? — No, I go ___ foot.（我走路去）', 'on', ['by', 'in', 'with'], '走路去是 on foot，固定搭配。', 'I go on foot.'],
    ['— Happy New Year! — ___ !', 'Happy New Year', ['Merry Christmas', 'Happy birthday', 'Good night'], '新年祝福互相说 Happy New Year!', 'Happy New Year!'],
    ['— Merry Christmas! — ___ !', 'Merry Christmas', ['Happy New Year', 'Happy birthday', 'Good morning'], '圣诞节祝福说 Merry Christmas!', 'Merry Christmas!'],
    ['🔊 听一听，选出你听到的句子', "Let's go to the zoo.", ["Let's go to the park.", "Let's go to school.", "Let's go home."], '你听到的是 Let\'s go to the zoo.（我们去动物园吧）。', "Let's go to the zoo."],
    ['— ___ ? — I\'m from China.（我来自中国）', 'Where are you from', ['Where are you', 'What are you from', 'Who are you from'], '问来自哪里说 Where are you from?', 'Where are you from?'],
  ]),
  F('g2-english-23', 2, '阅读', '小短文阅读：我的朋友', [
    ['阅读：Lily is my friend. She is seven. She likes drawing. She can draw cats and dogs.\n问：How old is Lily?', 'Seven.', ['Six.', 'Eight.', 'Nine.'], '短文说 She is seven.，Lily 七岁。', 'Lily is my friend. She is seven.'],
    ['阅读：Tom has a dog. Its name is Max. Max is black and white. It likes running.\n问：What colour is Max?', 'Black and white.', ['Brown.', 'Yellow.', 'Grey.'], '短文说 Max is black and white.（黑白相间）。', 'Max is black and white.'],
    ['阅读：I get up at seven. I have milk and bread for breakfast. Then I go to school by bus.\n问：How do I go to school?', 'By bus.', ['On foot.', 'By bike.', 'By car.'], '短文说 I go to school by bus.（坐公共汽车去学校）。', 'I go to school by bus.'],
    ['阅读：It is rainy today. We can\'t play outside. We read books at home. I like story books.\n问：Why can\'t we play outside?', 'Because it is rainy.', ['Because it is sunny.', 'Because it is cold.', 'Because we are tired.'], '短文说 It is rainy today.，因为下雨不能出去玩。', 'It is rainy today.'],
    ['阅读：My mother is a doctor. My father is a teacher. I want to be a singer.\n问：What does my father do?', 'He is a teacher.', ['He is a doctor.', 'He is a singer.', 'He is a driver.'], '短文说 My father is a teacher.（爸爸是老师）。', 'My father is a teacher.'],
    ['阅读：There is a park near my home. There are many flowers and trees. I play there on Sunday.\n问：When do I play in the park?', 'On Sunday.', ['On Monday.', 'On Saturday.', 'Every day.'], '短文说 I play there on Sunday.（星期天在那里玩）。', 'I play there on Sunday.'],
    ['阅读：The elephant is big. It has a long nose. It likes bananas. It can swim.\n问：What does the elephant like?', 'Bananas.', ['Apples.', 'Fish.', 'Grass only.'], '短文说 It likes bananas.（它喜欢香蕉）。', 'It likes bananas.'],
    ['阅读：Spring is warm. Flowers come out. Birds sing in the trees. I like spring best.\n问：Which season do I like best?', 'Spring.', ['Summer.', 'Autumn.', 'Winter.'], '短文说 I like spring best.（我最喜欢春天）。', 'I like spring best.'],
  ]),
  F('g2-english-24', 2, '阅读', '小短文阅读：动物和自然', [
    ['阅读：A panda is black and white. It lives in China. It likes eating bamboo. It is very cute.\n问：Where does a panda live?', 'In China.', ['In Africa.', 'In the sea.', 'In Australia.'], '短文说 It lives in China.（熊猫生活在中国）。', 'It lives in China.'],
    ['阅读：Fish live in water. They can swim. They have no legs. They eat small plants and animals.\n问：Can fish swim?', 'Yes, they can.', ['No, they can\'t.', 'Yes, they fly.', 'No, they run.'], '短文说 They can swim.（鱼会游泳）。', 'They can swim.'],
    ['阅读：In winter, it is cold and snowy. Children make snowmen. They wear coats and gloves.\n问：What do children wear in winter?', 'Coats and gloves.', ['T-shirts and shorts.', 'Dresses and hats only.', 'Swimsuits.'], '短文说 They wear coats and gloves.（穿外套和手套）。', 'They wear coats and gloves.'],
    ['阅读：The sun rises in the east. It sets in the west. We get light and heat from the sun.\n问：Where does the sun rise?', 'In the east.', ['In the west.', 'In the north.', 'In the south.'], '短文说 The sun rises in the east.（太阳从东方升起）。', 'The sun rises in the east.'],
    ['阅读：Lucy has a cat and a rabbit. The cat likes fish. The rabbit likes carrots. Lucy loves them.\n问：What does the rabbit like?', 'Carrots.', ['Fish.', 'Bamboo.', 'Bones.'], '短文说 The rabbit likes carrots.（兔子喜欢胡萝卜）。', 'The rabbit likes carrots.'],
    ['阅读：Today is Saturday. We go to the zoo. We see lions, monkeys and giraffes. We are happy.\n问：What day is it today?', 'Saturday.', ['Sunday.', 'Friday.', 'Monday.'], '短文说 Today is Saturday.（今天星期六）。', 'Today is Saturday.'],
    ['阅读：A seed needs water and sun. It grows into a plant. The plant has green leaves and red flowers.\n问：What does a seed need?', 'Water and sun.', ['Milk and bread.', 'Fish and rice.', 'Books and pens.'], '短文说 A seed needs water and sun.（种子需要水和阳光）。', 'A seed needs water and sun.'],
    ['阅读：Ben can play football and basketball. He can\'t swim. He wants to learn swimming this summer.\n问：What can\'t Ben do?', 'Swim.', ['Play football.', 'Play basketball.', 'Run.'], '短文说 He can\'t swim.（他不会游泳）。', "He can't swim."],
  ]),
];
