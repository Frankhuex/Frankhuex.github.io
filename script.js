import { stepCovers } from "./cover-physics.mjs?v=20261102-circles";
import { setupBambooIntro } from "./bamboo-intro.mjs?v=20261130-bamboo-v2";

const musicItems = [
    {
        title: "Spring",
        description: "Trap/Jazz/Trance/Future Bass",
        href: "https://music.163.com/song?id=3406688729",
        tag: "Single",
        action: "立刻收听",
        image: "./Images/Spring.jpg",
        external: true,
    },
    {
        title: "Gray Efflorescence",
        description: "Drum&Bass",
        href: "https://music.163.com/song?id=3381153208",
        tag: "Collab",
        action: "立刻收听",
        image: "./Images/无只因生还.jpg",
        external: true,
    },
    {
        title: "Autotelic Drill",
        description: "Speedcore；Rotaeno公募/Dynamix公募参赛曲",
        href: "https://music.163.com/song?id=3380009316",
        tag: "Single",
        action: "立刻收听",
        image: "./Images/AutotelicDrill.jpg",
        external: true,
    },
    {
        title: "Solace",
        description: "Artcore",
        href: "https://music.163.com/song?id=2708814604",
        tag: "Single",
        action: "立刻收听",
        image: "./Images/Solace.jpg",
        external: true,
    },
    {
        title: "Melee",
        description: "UK Hardcore x Metal",
        href: "https://music.163.com/song?id=2668756564",
        tag: "Single",
        action: "立刻收听",
        image: "./Images/Melee.jpg",
        external: true,
    },
    {
        title: "Navigating",
        description: "Melodic Dubstep",
        href: "https://music.163.com/song?id=2647217865",
        tag: "Single",
        action: "立刻收听",
        image: "./Images/Navigating.jpg",
        external: true,
    },
    {
        title: "E-Lunar",
        description: "Hard Renaissance",
        href: "https://music.163.com/song?id=2609522789",
        tag: "Single",
        action: "立刻收听",
        image: "./Images/E-Lunar.jpg",
        external: true,
    },
    {
        title: "Out of Range",
        description: "Hardcore",
        href: "https://music.163.com/#/song?id=2135768741",
        tag: "Single",
        action: "立刻收听",
        image: "./Images/OutofRange.jpg",
        external: true,
    },
    {
        title: "Departure",
        description: "Future House + Complextro",
        href: "https://music.163.com/#/song?id=2066356757",
        tag: "Single",
        action: "立刻收听",
        image: "./Images/Departure.jpg",
        external: true,
    },
    {
        title: "STE",
        description: "Metal + Moombacore",
        href: "https://music.163.com/#/song?id=2056998899",
        tag: "Single",
        action: "立刻收听",
        image: "./Images/STE.jpg",
        external: true,
    },
    {
        title: "Think",
        description: "Melodic Dubstep",
        href: "https://music.163.com/#/song?id=2017887550",
        tag: "Single",
        action: "立刻收听",
        image: "./Images/Think.jpg",
        external: true,
    },
    {
        title: "天一生水",
        description: "With 王乐之 / 陈安谕",
        href: "https://music.163.com/song?id=2145606947",
        tag: "Collab",
        action: "立刻收听",
        image: "./Images/天一生水.jpg",
        external: true,
    },
    {
        title: "困意天马时钟悖论",
        description: "With D2303",
        href: "https://music.163.com/song?id=1947150471",
        tag: "Collab",
        action: "立刻收听",
        image: "./Images/悖论方形.jpg",
        external: true,
    },
];

const onlineProjects = [
    {
        title: "无只因生还",
        description: "沿着旋律，从杏城街头一路追到北极",
        href: "./Line/",
        tag: "音乐游戏",
        action: "进入",
    },
    {
        title: "Orbit Road",
        description: "把 Rotaeno 游玩轨迹转化为三维星际赛道",
        href: "./OrbitRoad/",
        tag: "可视化",
        action: "进入",
    },
    {
        title: "雀理 RiichiTrainer",
        description: "日麻向听与牌效练习",
        href: "./RiichiTrainer/index.html",
        tag: "麻将练习",
        action: "练习",
    },
    {
        title: "DeepLearningTheDeepLearning",
        description: "交互式可视化神经网络教学模拟器",
        href: "./DeepLearningTheDeepLearning/index.html",
        tag: "Tool",
        action: "进入",
    },
    {
        title: "五子棋",
        description: "五子棋在线人机/双人对战",
        href: "./FivePiece/index.html",
        tag: "棋类游戏",
        action: "游玩",
    },
    {
        title: "SpectrumStudio",
        description: "制作音频频谱可视化视频",
        href: "./SpectrumStudio/index.html",
        tag: "Tool",
        action: "进入",
    },
    {
        title: "Q 弹工坊",
        description: "制作Q弹动图",
        href: "./QSpring/index.html",
        tag: "动图工具",
        action: "进入",
    },
    {
        title: "In Falsus 哈农",
        description: "单手 6k 哈农练习",
        href: "./InFalsusHanon/index.html",
        tag: "Tool",
        action: "游玩",
    },
    {
        title: "HJGAO 卡牌编辑器",
        description: "创建卡组导入 HJGAO 卡牌游戏",
        href: "./HJGAOCardStudio/index.html",
        tag: "Tool",
        action: "进入",
    },
    {
        title: "大模型发展史",
        description: "各家大模型发布时间轴",
        href: "./AIModelTimeline/index.html",
        tag: "Tool",
        action: "进入",
    },
    {
        title: "Dancing Line 采音器",
        description: "Dancing Line 采音辅助工具",
        href: "./DLChart/index.html",
        tag: "Tool",
        action: "进入",
    },
    {
        title: "Dancing Line 铺路器体验平台",
        description: "Dancing Line 铺路器在线体验平台",
        href: "./DLTemplate/index.html",
        tag: "Unity 3D",
        action: "游玩",
    },
    {
        title: "Dancing Line - Gray Efflorescence",
        description: "Dancing Line 饭制关卡《Gray Efflorescence》",
        href: "./DancingLine/index.html",
        tag: "Unity 3D",
        action: "游玩",
    },
    {
        title: "Pixel Paradox",
        description: "首个 Unity 游戏 Demo",
        href: "./PixelAdventure/index.html",
        tag: "Unity 2D",
        action: "游玩",
    },
    {
        title: "美国大选 3D",
        description: "美国大选嵌套井字棋 3D版 单机版",
        href: "./USElection3D/index.html",
        tag: "Unity 3D",
        action: "游玩",
    },
    {
        title: "薇茜",
        description: "基于接龙小说《薇茜》的横版2D游戏（WIP）",
        href: "./Vyshee/index.html",
        tag: "Unity 2D",
        action: "游玩",
    },
    {
        title: "东方竹里馆",
        description: "STG 射击游戏",
        href: "./TouhouBambooHub/index.html",
        tag: "2D Game",
        action: "游玩",
    },
    {
        title: "东方竹里馆 2",
        description: "STG 射击游戏",
        href: "./TouhouBambooHubNew/index.html",
        tag: "Unity 2D",
        action: "游玩",
    },
    {
        title: "东方竹里馆 3",
        description: "STG 射击游戏",
        href: "./TouhouBambooHub3/index.html",
        tag: "Unity 2D",
        action: "游玩",
    },
    {
        title: "立瓶子",
        description: "立瓶子模拟器",
        href: "./立瓶子Web/index.html",
        tag: "Unity 3D",
        action: "游玩",
    },
];

const downloads = [
    {
        title: "美国大选 3D 联机版（Mac）",
        description: "Unity 下载包",
        href: "./Games/US%20Election%20Online%20(Mac).zip",
        tag: "Unity 3D",
        action: "下载",
        download: true,
    },
    {
        title: "美国大选 3D 联机版（Windows）",
        description: "Unity 下载包",
        href: "./Games/US%20Election%20Online%20(Windows).zip",
        tag: "Unity 3D",
        action: "下载",
        download: true,
    },
    {
        title: "五子棋",
        description: "Pygame 游戏",
        href: "./Games/%E4%BA%94%E5%AD%90%E6%A3%8B5.0.zip",
        tag: "Pygame",
        action: "下载",
        download: true,
    },
    {
        title: "D2303 模拟器",
        description: "Pygame 游戏",
        href: "./Games/D2303%201.3.zip",
        tag: "Pygame",
        action: "下载",
        download: true,
    },
    {
        title: "4K 音游",
        description: "Pygame 游戏",
        href: "./Games/%E9%9F%B3%E6%B8%B80.1%EF%BC%88%E5%9C%A8const.py%E4%BF%AE%E6%94%B9%E9%94%AE%E4%BD%8D%EF%BC%89.zip",
        tag: "Pygame",
        action: "下载",
        download: true,
    },
    {
        title: "美国大选",
        description: "Python 游戏",
        href: "./Games/%E7%BE%8E%E5%9B%BD%E5%A4%A7%E9%80%89Frank_v2_1.py",
        tag: "Python",
        action: "下载",
        download: true,
    },
    {
        title: "推双箱",
        description: "Pygame 游戏",
        href: "./Games/%E6%8E%A8%E7%AE%B1%E5%AD%901.1.zip",
        tag: "Pygame",
        action: "下载",
        download: true,
    },
    {
        title: "华容道",
        description: "Pygame 游戏",
        href: "./Games/HuaRongDao.zip",
        tag: "Pygame",
        action: "下载",
        download: true,
    },
    {
        title: "风石",
        description: "基于 Pygame 的日记应用",
        href: "./Games/WindRock_v1_0.zip",
        tag: "Pygame",
        action: "下载",
        download: true,
    },
];

const legacyTools = [
    {
        title: "猜数字",
        description: "前端初学 Demo",
        href: "./GuessNumbers/GuessNumbers.html",
        tag: "Web",
        action: "打开项目",
    },
    {
        title: "三维向量叉乘计算器",
        description: "前端初学 Demo",
        href: "./CrossPro/CrossPro.html",
        tag: "Web",
        action: "打开项目",
    },
    {
        title: "方块旋转",
        description: "Unity Helloworld",
        href: "./CubeRotation/index.html",
        tag: "Unity 3D",
        action: "打开项目",
    },
];

const fictionItems = [
    {
        title: "BambooPress",
        description: "竹林小说阅读站",
        href: "./BambooPress/index.html",
        tag: "Fiction",
        action: "阅读",
    },
    {
        title: "N-Gram 文艺复兴",
        description: "基于 N-Gram 算法的文本生成",
        href: "./ngram_renaissance.html",
        tag: "Site",
        action: "进入",
    },
    {
        title: "竹里馆",
        description: "小说接龙平台",
        href: "http://106.13.161.72:10001",
        tag: "Bamboohub",
        action: "前往",
        external: true,
    },
    {
        title: "设定集",
        description: "一个庞大的世界观设定集",
        href: "./SettingSet/SettingSet.html",
        tag: "SettingSet",
        action: "阅读",
    },
    {
        title: "薇茜",
        description: "经典小说",
        href: "https://docs.qq.com/doc/p/7c1f005d111162b91bec3eaedfe71956932efdb8?nlc=1",
        tag: "Fiction",
        action: "阅读",
        external: true,
    },
    {
        title: "薇茜 II",
        description: "经典小说",
        href: "https://docs.qq.com/doc/p/e05403471610df87c2efb4be2e5577b9624d3d36?nlc=1",
        tag: "Fiction",
        action: "阅读",
        external: true,
    },
    {
        title: "日更",
        description: "经典小说",
        href: "https://docs.qq.com/doc/p/d68a66450c62f39e634a444e6fd93e04d5dc3ebd?nlc=1",
        tag: "Fiction",
        action: "阅读",
        external: true,
    },
];

const socialItems = [
    {
        title: "bilibili",
        description: "视频投稿",
        href: "https://space.bilibili.com/453811839",
        tag: "Video",
        action: "前往",
        external: true,
    },
    {
        title: "QQ 音乐",
        description: "音乐平台",
        href: "https://y.qq.com/n/ryqq/profile/like/song?uin=oi-A7wEzNK-k7c**",
        tag: "Music",
        action: "前往",
        external: true,
    },
    {
        title: "网易云音乐",
        description: "音乐平台",
        href: "https://music.163.com/#/artist?id=49199537",
        tag: "Music",
        action: "前往",
        external: true,
    },
    {
        title: "Soundcloud",
        description: "海外音乐平台",
        href: "https://soundcloud.com/frankhuex",
        tag: "Music",
        action: "前往",
        external: true,
    },
    {
        title: "GitHub",
        description: "代码仓库",
        href: "https://github.com/Frankhuex",
        tag: "Code",
        action: "前往",
        external: true,
    }
];

const extraItems = [
    {
        title: "Milo Dakota",
        description: "友链",
        href: "https://milo-dakota.github.io",
        tag: "Friend",
        action: "访问",
        external: true,
    },
    {
        title: "小花",
        description: "东方虾球馆",
        href: "https://riiiice-ao.github.io/touhouxiaqio",
        tag: "Friend",
        action: "访问",
        external: true,
    },
    {
        title: "Caspian Lin",
        description: "FinDashBoard",
        href: "https://caspian-lin.github.io/FinDashboard/zh/",
        tag: "Friend",
        action: "访问",
        external: true,
    },
    {
        title: "Plafle",
        description: "友链",
        href: "https://plafle.github.io",
        tag: "Friend",
        action: "访问",
        external: true,
    },
    {
        title: "Lansel",
        description: "友链",
        href: "https://lansel2024.github.io",
        tag: "Friend",
        action: "访问",
        external: true,
    },
    {
        title: "Shakyon",
        description: "友链",
        href: "https://shakyon.github.io",
        tag: "Friend",
        action: "访问",
        external: true,
    },
    {
        title: "Howaaard",
        description: "友链",
        href: "https://howaaard0423.github.io",
        tag: "Friend",
        action: "访问",
        external: true,
    },
    {
        title: "Rotor",
        description: "友链",
        href: "https://helicbamboo.github.io",
        tag: "Friend",
        action: "访问",
        external: true,
    },
    {
        title: "效实 D2303",
        description: "高中记忆",
        href: "https://diligent-eagle-143h4l.mysxl.cn",
        tag: "School",
        action: "访问",
        external: true,
    },
    {
        title: "资源页",
        description: "隐藏资源站",
        href: "./Home/links.html",
        tag: "Resource",
        action: "进入",
    },
];

const archiveItems = [
    {
        title: "旧版主页",
        description: "早期的主页版本。",
        href: "./Home/home.html",
    },
    {
        title: "更旧版主页",
        description: "更早期的主页版本。",
        href: "./Home/oldhome.html",
    },
];

const featuredProjects = [
    { ...onlineProjects[0], image: "./Line/cover.jpg", imageAlt: "杏城面包店与春日草地间的折线路径" },
    { ...onlineProjects[1], image: "./OrbitRoad/cover.jpg", imageAlt: "飞船沿星环下的玻璃轨道航行" },
];

const targetMap = {
    "project-showcase": featuredProjects,
    "music-grid": musicItems,
    "online-grid": onlineProjects.slice(2),
    "download-grid": downloads,
    "legacy-tools-grid": legacyTools,
    "fiction-grid": fictionItems,
    "social-grid": socialItems,
    "extra-grid": extraItems,
};

function createCard(item, arrowOnly) {
    const article = document.createElement("article");
    article.className = `site-card${item.retired ? " is-retired" : ""}`;

    const link = document.createElement("a");
    link.className = "card-link";
    link.href = new URL(item.href, import.meta.url).href;

    if (item.external || item.download || !item.href.startsWith("#")) {
        link.target = "_blank";
        link.rel = "noopener noreferrer";
    }

    if (item.download) {
        link.setAttribute("download", "");
    }

    if (item.image) {
        const media = document.createElement("div");
        media.className = "card-media";

        const img = document.createElement("img");
        img.src = new URL(item.image, import.meta.url).href;
        img.alt = item.imageAlt || `${item.title} 封面`;
        img.loading = "lazy";
        img.decoding = "async";
        media.appendChild(img);
        link.appendChild(media);
    }

    const copy = document.createElement("div");
    copy.className = "card-copy";

    if (item.tag) {
        const topline = document.createElement("div");
        topline.className = "card-topline";

        const tag = document.createElement("span");
        tag.textContent = item.tag;
        topline.appendChild(tag);
        copy.appendChild(topline);
    }

    const title = document.createElement("h4");
    title.textContent = item.title;
    if (item.retired) {
        const status = document.createElement("span");
        status.className = "status";
        status.textContent = "已停服";
        title.appendChild(status);
    }

    const desc = document.createElement("p");
    desc.textContent = item.description.replace("（已停服）", "");

    const action = document.createElement("div");
    action.className = "card-action";
    if (arrowOnly) {
        copy.classList.add("has-card-arrow");
        action.textContent = item.action === "下载" ? "↓" : item.external ? "↗" : "→";
        action.setAttribute("aria-hidden", "true");
    } else {
        action.textContent = item.external ? `${item.action} ↗` : item.action;
    }

    copy.append(title, desc, action);
    link.appendChild(copy);
    article.appendChild(link);

    return article;
}

function createArchiveCard(item) {
    const linkCard = document.createElement("a");
    linkCard.className = "archive-card";
    linkCard.href = new URL(item.href, import.meta.url).href;
    linkCard.target = "_blank";
    linkCard.rel = "noopener noreferrer";

    const title = document.createElement("h3");
    title.textContent = item.title;

    const description = document.createElement("p");
    description.textContent = item.description;

    linkCard.append(title, description);
    return linkCard;
}

function renderCards() {
    Object.entries(targetMap).forEach(([id, items]) => {
        const container = document.getElementById(id);

        if (!container) {
            return;
        }

        items.forEach((item) => {
            const arrowOnly = id === "fiction-grid" || id === "social-grid" || id === "extra-grid"
                || ["游玩", "进入", "下载"].includes(item.action);
            container.appendChild(createCard(item, arrowOnly));
        });
    });

    const archive = document.getElementById("archive-grid");

    if (archive) {
        archiveItems.forEach((item) => {
            archive.appendChild(createArchiveCard(item));
        });
    }
}

function setupFloatingCovers() {
    const covers = [
        { title: "BlearyDesire", image: "./Images/BlearyDesire.png" },
        ...musicItems,
    ].filter(item => item.image);
    const field = document.querySelector(".floating-covers");
    if (!field) return;
    const cards = [...field.querySelectorAll(".cover-card")];
    let currentImages = new Set();
    const shuffle = () => {
        // Prefer an entirely new set; each batch contains four different songs.
        const pool = covers.filter(item => !currentImages.has(item.image));
        for (let i = pool.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [pool[i], pool[j]] = [pool[j], pool[i]];
        }
        currentImages = new Set(pool.slice(0, cards.length).map(item => item.image));
        cards.forEach((card, i) => {
            const item = pool[i];
            const img = card.querySelector("img");
            img.src = new URL(item.image, import.meta.url).href;
            img.alt = `${item.title} 封面`;
            img.draggable = false;
            img.decoding = "async";
        });
    };
    shuffle();
    document.querySelector(".shuffle-covers").addEventListener("click", shuffle);
    const bodies = cards.map((card, i) => ({
        angle: Math.random() * Math.PI * 2,
        spin: (i % 2 ? -1 : 1) * (.25 + Math.random() * .35),
        x: i % 2 ? .59 : .09,
        y: i < 2 ? .09 : .58,
        vx: (i % 2 ? -1 : 1) * (.10 + Math.random() * .05),
        vy: (i < 2 ? 1 : -1) * (.08 + Math.random() * .05),
    }));
    let width = field.clientWidth;
    let height = field.clientHeight / width;
    const draw = () => bodies.forEach((body, i) => {
        cards[i].style.transform = `translate3d(${body.x * width}px, ${body.y * width}px, 0)`;
        cards[i].querySelector("img").style.transform = `rotate(${body.angle}rad)`;
    });
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    let previous = 0, time = 0, frame = 0;
    let visible = true;
    const tick = now => {
        frame = 0;
        if (document.hidden || !visible || reducedMotion.matches) { previous = 0; return; }
        const elapsed = previous ? Math.min((now - previous) / 1000, .05) : 0;
        previous = now;
        const steps = Math.max(1, Math.ceil(elapsed / (1 / 120)));
        for (let i = 0; i < steps; i++) {
            time += elapsed / steps;
            stepCovers(bodies, height, elapsed / steps, time);
        }
        draw();
        frame = requestAnimationFrame(tick);
    };
    const resume = () => {
        if (!frame && !document.hidden && visible && !reducedMotion.matches) frame = requestAnimationFrame(tick);
    };
    cards.forEach((card, i) => {
        const body = bodies[i];
        let drag = null;
        card.addEventListener("pointerdown", event => {
            if (!event.isPrimary || event.button !== 0 || bodies.some(b => b.held)) return;
            event.preventDefault();
            card.setPointerCapture(event.pointerId);
            const bounds = field.getBoundingClientRect();
            drag = { id:event.pointerId, offsetX:(event.clientX-bounds.left)/width-body.x,
                offsetY:(event.clientY-bounds.top)/width-body.y, samples:[] };
            body.held = true;
            body.vx = body.vy = body.spin = 0;
            card.classList.add("is-dragging");
            drag.samples.push({x:body.x,y:body.y,t:event.timeStamp});
        });
        const move = event => {
            if (!drag || drag.id !== event.pointerId) return;
            const bounds = field.getBoundingClientRect();
            body.x = Math.max(.025, Math.min(.655, (event.clientX-bounds.left)/width-drag.offsetX));
            body.y = Math.max(.025, Math.min(height-.345, (event.clientY-bounds.top)/width-drag.offsetY));
            drag.samples.push({x:body.x,y:body.y,t:event.timeStamp});
            drag.samples = drag.samples.filter(s => event.timeStamp-s.t <= 100);
            draw();
        };
        card.addEventListener("pointermove", move);
        const release = event => {
            if (!drag || drag.id !== event.pointerId) return;
            if (event.type === "pointerup") move(event);
            const first = drag.samples[0];
            const seconds = first ? (event.timeStamp-first.t)/1000 : 0;
            if (event.type === "pointerup" && seconds > .008 && seconds < .2 && !reducedMotion.matches) {
                body.vx = Math.max(-2, Math.min(2, (body.x-first.x)/seconds));
                body.vy = Math.max(-2, Math.min(2, (body.y-first.y)/seconds));
                body.spin = Math.max(-8, Math.min(8, ((drag.offsetX-.16)*body.vy - (drag.offsetY-.16)*body.vx) * 50));
            } else body.vx = body.vy = 0;
            body.held = false;
            drag = null;
            card.classList.remove("is-dragging");
            if (card.hasPointerCapture(event.pointerId)) card.releasePointerCapture(event.pointerId);
            resume();
        };
        card.addEventListener("pointerup", release);
        card.addEventListener("pointercancel", release);
        card.addEventListener("lostpointercapture", release);
    });
    new ResizeObserver(() => {
        width = field.clientWidth;
        if (!width) return;
        height = field.clientHeight / width;
        stepCovers(bodies, height, 0, time);
        draw();
    }).observe(field);
    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        resume();
    }).observe(field);
    document.addEventListener("visibilitychange", resume);
    reducedMotion.addEventListener("change", () => {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        previous = 0;
        resume();
    });
    draw();
    resume();
    return () => {
        if (reducedMotion.matches) return;
        bodies.forEach((body, i) => {
            if (body.held) return;
            const angle = (i * Math.PI * 0.5) + 0.4;
            body.vx += Math.cos(angle) * 0.24;
            body.vy += Math.sin(angle) * 0.22;
            body.spin += (i % 2 ? -1 : 1) * 0.65;
        });
        resume();
    };
}

function setupMenu() {
    const button = document.querySelector(".menu-toggle");
    const menu = document.querySelector(".site-menu");
    const closeMenu = () => {
        button.setAttribute("aria-expanded", "false");
        button.setAttribute("aria-label", "打开导航");
        menu.classList.remove("is-open");
    };
    button.addEventListener("click", () => {
        const expanded = button.getAttribute("aria-expanded") !== "true";
        button.setAttribute("aria-expanded", String(expanded));
        button.setAttribute("aria-label", expanded ? "关闭导航" : "打开导航");
        menu.classList.toggle("is-open", expanded);
    });
    menu.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
        closeMenu();
        const target = document.querySelector(link.getAttribute("href"));
        target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
    }));
    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && button.getAttribute("aria-expanded") === "true") {
            closeMenu();
            button.focus();
        }
    });
    document.addEventListener("click", event => {
        if (!event.target.closest(".topbar")) closeMenu();
    });
    matchMedia("(min-width: 681px)").addEventListener("change", closeMenu);
}

function setupNavigation() {
    const links = [...document.querySelectorAll(".site-menu a")];
    const sections = links.map(link => document.querySelector(link.getAttribute("href")));
    let scheduled = false;
    const update = () => {
        let current = -1;
        sections.forEach((section, index) => {
            if (section.getBoundingClientRect().top <= 160) current = index;
        });
        if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4) {
            current = sections.length - 1;
        }
        links.forEach((link, index) => {
            if (index === current) link.setAttribute("aria-current", "location");
            else link.removeAttribute("aria-current");
        });
        scheduled = false;
    };
    window.addEventListener("scroll", () => {
        if (!scheduled) { scheduled = true; requestAnimationFrame(update); }
    }, { passive: true });
    window.addEventListener("resize", update);
    update();
}

renderCards();
const nudgeCovers = setupFloatingCovers();
setupMenu();
setupNavigation();
setupBambooIntro({ onSettle: nudgeCovers });
