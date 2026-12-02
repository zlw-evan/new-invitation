(() => {
  "use strict";

  // Dinner route endpoints use the malls' coordinates. The pin link searches for the restaurant itself.
  const taikooLi = { name: "前滩太古里", point: [121.476983, 31.154812], gcj: [121.481489, 31.152823] };
  const crystalPlaza = { name: "晶耀前滩", point: [121.472448, 31.154484], gcj: [121.476969, 31.152508] };
  const restaurants = {
    otf: { name: "OTF Sicilia 假日餐厅(全国首店)", mapLabel: "假日餐厅", keyword: "OTF Sicilia 假日餐厅 前滩太古里", venue: taikooLi },
    mango: { name: "mango tree芒果树餐厅(前滩太古里店)", mapLabel: "芒果树", keyword: "芒果树泰国餐厅 前滩太古里", venue: taikooLi },
    nanli: { name: "南里山房·新淮扬菜(晶耀前滩店)", mapLabel: "南里山房", keyword: "南里山房 晶耀前滩", venue: crystalPlaza }
  };
  // The canvas uses WGS84 positions. Gaode navigation uses GCJ-02.
  const stops = [
    { name: "上海南站", point: [121.42488, 31.15501], gcj: [121.429462, 31.153127] },
    { name: "世博会博物馆", point: [121.47758, 31.19639], gcj: [121.482909, 31.194579] },
    { name: "松鹤楼 · 博荟广场", point: [121.47565, 31.19944], gcj: [121.4808, 31.1975] },
    { name: "双子山", point: [121.4733, 31.1746], gcj: [121.4783, 31.1727] },
    { name: "后滩滨江", point: [121.46495, 31.1828], gcj: [121.4701, 31.1808] }
  ];
  const dinnerIndex = stops.length;
  const legs = [
    { from: 0, to: 1, mode: "car", label: "打车", text: "上海南站 → 世博馆" },
    { from: 1, to: 2, mode: "walk", label: "步行", text: "世博馆 → 博荟广场" },
    { from: 2, to: 3, mode: "bus", label: "地铁", text: "博荟广场 → 双子山" },
    { from: 3, to: 4, mode: "walk", label: "步行", text: "双子山 → 后滩" },
    { from: 4, to: dinnerIndex, mode: "car", label: "接驳" },
    { from: dinnerIndex, to: 0, mode: "bus", label: "地铁" }
  ];

  const get = id => document.getElementById(id);
  const canvas = get("map-canvas");
  const pinsRoot = get("map-pins");
  const map = get("map");
  const mapKind = get("map-kind");
  const imageryCredit = get("imagery-credit");
  const reset = get("map-reset");
  const selection = get("map-selection");
  const links = get("legs");
  const form = get("note-form");
  const submit = get("reply-submit");
  const message = get("message");
  const status = get("status");
  const copyFallback = get("copy-fallback");
  const copyText = get("copy-text");
  const options = [...document.querySelectorAll('input[name="dinner"]')];
  const storageKey = "shanghai-riverside-2026-12-05";
  const endpoint = form.dataset.endpoint;
  const emailEnabled = Boolean(endpoint) && ["http:", "https:"].includes(window.location.protocol);

  function readDraft() {
    try {
      return JSON.parse(localStorage.getItem(storageKey)) || {};
    } catch {
      return {};
    }
  }
  const draft = readDraft();
  let dinner = Object.hasOwn(restaurants, draft.dinner) ? draft.dinner : "otf";
  stops.push(restaurants[dinner].venue);
  let active = 1;
  let view;
  let full = false;
  const tiles = new Map();
  if (typeof draft.message === "string") message.value = draft.message.slice(0, message.maxLength);
  options.forEach(option => { option.checked = option.value === dinner; });

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ dinner, message: message.value }));
      return true;
    } catch {
      return false;
    }
  }

  function pinLabel(index) {
    return index === dinnerIndex ? restaurants[dinner].mapLabel : stops[index].name;
  }

  const pins = stops.map((_, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pin";
    button.textContent = index + 1;
    button.addEventListener("click", () => setActive(index));
    pinsRoot.append(button);
    return button;
  });

  function setActive(index) {
    active = index;
    pins.forEach((pin, i) => {
      const label = pinLabel(i);
      pin.setAttribute("aria-label", label);
      pin.title = label;
      pin.setAttribute("aria-pressed", String(i === active));
    });
    const keyword = active === dinnerIndex ? restaurants[dinner].keyword : stops[active].name;
    const link = document.createElement("a");
    link.href = "https://uri.amap.com/search?" + new URLSearchParams({ keyword, city: "310000", callnative: "1" });
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = pinLabel(active);
    selection.replaceChildren(link);
  }

  function renderLegs() {
    const venueName = stops[dinnerIndex].name;
    const waypoint = index => [...stops[index].gcj, stops[index].name].join(",");
    links.replaceChildren(...legs.map(leg => {
      const item = document.createElement("li");
      const link = document.createElement("a");
      const badge = document.createElement("mark");
      const label = document.createElement("span");
      link.href = "https://uri.amap.com/navigation?" + new URLSearchParams({
        from: waypoint(leg.from), to: waypoint(leg.to), mode: leg.mode, coordinate: "gaode", callnative: "1"
      });
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      badge.textContent = leg.label;
      if (leg.mode === "walk") badge.className = "walk";
      label.textContent = leg.text ?? (leg.to === dinnerIndex ? `后滩 → ${venueName}` : `${venueName} → 上海南站`);
      link.append(badge, label);
      item.append(link);
      return item;
    }));
  }

  const imageryTiles = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/";
  const river = [
    [121.502, 31.2025], [121.493, 31.195], [121.483, 31.189],
    [121.4732, 31.1865], [121.466, 31.1828], [121.4588, 31.1764],
    [121.4567, 31.1695], [121.457, 31.1628], [121.454, 31.154], [121.449, 31.145]
  ];

  function mercator([longitude, latitude]) {
    const sine = Math.sin(latitude * Math.PI / 180);
    return [256 * (longitude + 180) / 360, 128 - 64 / Math.PI * Math.log((1 + sine) / (1 - sine))];
  }

  function fitView() {
    const { width, height } = canvas.getBoundingClientRect();
    if (width < 100 || height < 100) return;
    const landmarks = full ? stops : stops.slice(1);
    const points = landmarks.map(stop => mercator(stop.point));
    const xs = points.map(point => point[0]);
    const ys = points.map(point => point[1]);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const scale = Math.min((width - 94) / (maxX - minX), (height - 96) / (maxY - minY));
    view = { x: (minX + maxX) / 2, y: (minY + maxY) / 2, zoom: Math.max(10, Math.log2(scale)) };
    reset.textContent = full ? "世博" : "全程";
    redraw();
  }

  function line(context, points, color, width, dash = []) {
    context.beginPath();
    points.forEach(([x, y], index) => {
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.strokeStyle = color;
    context.lineWidth = width;
    context.setLineDash(dash);
    context.lineCap = "round";
    context.lineJoin = "round";
    context.stroke();
  }

  function tile(zoom, row, column) {
    const address = `${zoom}/${row}/${column}`;
    if (tiles.has(address)) return tiles.get(address);
    const image = new Image();
    tiles.set(address, image);
    image.addEventListener("load", redraw);
    image.src = imageryTiles + address;
    return image;
  }

  function redraw() {
    if (!view) return;
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const resolution = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * resolution);
    canvas.height = Math.round(height * resolution);
    const context = canvas.getContext("2d");
    if (!context) return;
    context.scale(resolution, resolution);

    const scale = 2 ** view.zoom;
    const left = view.x * scale - width / 2;
    const top = view.y * scale - height / 2;
    const project = coords => {
      const [x, y] = mercator(coords);
      return [x * scale - left, y * scale - top];
    };
    context.fillStyle = "#eee6d8";
    context.fillRect(0, 0, width, height);
    for (let offset = 0; offset < width + height; offset += 27) {
      line(context, [[offset, 0], [offset - height, height]], "#fff7ec", 1);
      line(context, [[0, offset - width / 2], [width, offset]], "#f8f0e3", 1);
    }
    const water = river.map(project);
    line(context, water, "#b9c8be", 23 * 2 ** (view.zoom - 12.5));
    const [riverX, riverY] = project([121.4565, 31.1678]);
    context.font = '14px "Microsoft YaHei", sans-serif';
    context.fillStyle = "#495e56";
    context.fillText("黄浦江", riverX - 19, riverY);

    const tileZoom = Math.floor(view.zoom);
    const tileSize = 256 * 2 ** (view.zoom - tileZoom);
    const visibleTiles = [];
    for (let row = Math.floor(top / tileSize); row <= Math.floor((top + height) / tileSize); row++) {
      for (let column = Math.floor(left / tileSize); column <= Math.floor((left + width) / tileSize); column++) {
        visibleTiles.push({ image: tile(tileZoom, row, column), x: column * tileSize - left, y: row * tileSize - top });
      }
    }
    const showImagery = visibleTiles.every(({ image }) => image.complete && image.naturalWidth > 0);
    if (showImagery) {
      for (const { image, x, y } of visibleTiles) context.drawImage(image, x, y, tileSize + .5, tileSize + .5);
      context.fillStyle = "#35291928";
      context.fillRect(0, 0, width, height);
    }
    mapKind.textContent = showImagery ? "卫星底图" : "线路图";
    imageryCredit.hidden = !showImagery;

    const positions = stops.map(stop => project(stop.point));
    for (const leg of legs) {
      const points = [positions[leg.from], positions[leg.to]];
      const onFoot = leg.mode === "walk";
      line(context, points, "#fffaf3", 5.5);
      line(context, points, onFoot ? "#a85944" : "#93704a", 2.8, onFoot ? [] : [4, 4]);
    }

    const shifts = Array(stops.length).fill(0);
    for (const [first, second] of [[2, 1], [4, 3]]) {
      const [x1, y1] = positions[first];
      const [x2, y2] = positions[second];
      if (Math.hypot(x2 - x1, y2 - y1) < 31) {
        shifts[first] = -14;
        shifts[second] = 14;
      }
    }
    pins.forEach((pin, index) => {
      const point = positions[index];
      const shift = shifts[index];
      const [x, y] = [point[0] + shift, point[1]];
      if (shift) line(context, [point, [x, y]], "#fffaf3", 1.8);
      pin.style.left = x + "px";
      pin.style.top = y + "px";
      pin.hidden = x < 10 || x > width - 10 || y < 10 || y > height - 10;
    });
  }

  function changeZoom(delta) {
    const [x, y] = mercator(stops[active].point);
    view.zoom = Math.min(16.5, Math.max(10.2, view.zoom + delta));
    if (delta > 0) {
      view.x = (view.x + x) / 2;
      view.y = (view.y + y) / 2;
    }
    redraw();
  }

  get("map-plus").addEventListener("click", () => changeZoom(.55));
  get("map-minus").addEventListener("click", () => changeZoom(-.55));
  reset.addEventListener("click", () => {
    full = !full;
    fitView();
  });
  let drag;
  map.addEventListener("pointerdown", event => {
    if (!view || event.target !== canvas || event.button !== 0 || event.pointerType === "touch") return;
    drag = { x: event.clientX, y: event.clientY, cx: view.x, cy: view.y };
    map.setPointerCapture(event.pointerId);
  });
  map.addEventListener("pointermove", event => {
    if (!drag) return;
    const scale = 2 ** view.zoom;
    view.x = drag.cx - (event.clientX - drag.x) / scale;
    view.y = drag.cy - (event.clientY - drag.y) / scale;
    redraw();
  });
  for (const event of ["pointerup", "pointercancel"]) {
    map.addEventListener(event, () => { drag = undefined; });
  }

  options.forEach(option => option.addEventListener("change", () => {
    if (!option.checked) return;
    dinner = option.value;
    save();
    const venue = restaurants[dinner].venue;
    if (stops[dinnerIndex] !== venue) {
      stops[dinnerIndex] = venue;
      fitView();
    }
    setActive(dinnerIndex);
    renderLegs();
    copyFallback.hidden = true;
    status.textContent = "";
  }));

  message.addEventListener("input", () => {
    save();
    copyFallback.hidden = true;
    status.textContent = "";
  });

  function showCopyText(reply) {
    copyText.value = reply;
    copyFallback.hidden = false;
    copyText.focus();
    copyText.select();
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (submit.disabled) return;
    save();
    const choice = restaurants[dinner].name;
    const note = message.value.trim();
    const reply = ["12 月 5 日 · 上海", "晚餐选 " + choice, note].filter(Boolean).join("\n");

    if (emailEnabled) {
      const submitLabel = submit.textContent;
      submit.disabled = true;
      submit.textContent = "发送中…";
      status.textContent = "正在提交回复。";
      copyFallback.hidden = true;
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ _subject: "12 月 5 日上海邀约回复", "晚餐": choice, "留言": note })
        });
        const result = await response.json();
        if (!response.ok || ![true, "true"].includes(result.success)) throw new Error("Submission rejected");
        status.textContent = "回复已提交。";
      } catch {
        status.textContent = "未能提交，可以重试或复制回复。";
        showCopyText(reply);
      } finally {
        submit.disabled = false;
        submit.textContent = submitLabel;
      }
      return;
    }

    try {
      await navigator.clipboard.writeText(reply);
      status.textContent = "已复制，可发给对方。";
      copyFallback.hidden = true;
    } catch {
      status.textContent = "可从下方复制。";
      showCopyText(reply);
    }
  });

  const music = get("background-music");
  function playAfterInteraction(event) {
    if (!event.isTrusted) return;
    music.play().then(() => {
      window.removeEventListener("click", playAfterInteraction, true);
      window.removeEventListener("keydown", playAfterInteraction, true);
    }).catch(() => {});
  }

  music.play().catch(error => {
    if (error.name !== "NotAllowedError") return;
    window.addEventListener("click", playAfterInteraction, true);
    window.addEventListener("keydown", playAfterInteraction, true);
  });

  function startFallingLeaves() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const count = window.innerWidth < 600 ? 20 : 30;
    const fragment = document.createDocumentFragment();
    for (let index = 0; index < count; index++) {
      const leaf = document.createElement("span");
      const drift = (Math.random() - .5) * 175;
      const duration = 6.5 + Math.random() * 3.7;
      leaf.className = "falling-leaf";
      leaf.style.setProperty("--x", `${((index + Math.random()) / count) * 100}%`);
      leaf.style.setProperty("--size", `${10 + Math.random() * 19}px`);
      leaf.style.setProperty("--alpha", .40 + Math.random() * .26);
      leaf.style.setProperty("--angle", `${Math.random() * 180}deg`);
      leaf.style.setProperty("--sway", `${drift * .38}px`);
      leaf.style.setProperty("--drift", `${drift}px`);
      leaf.style.setProperty("--duration", `${duration}s`);
      leaf.style.setProperty("--delay", `${-Math.random() * duration}s`);
      fragment.append(leaf);
    }
    get("falling-leaves").append(fragment);
  }

  startFallingLeaves();
  setActive(active);
  renderLegs();
  fitView();
  if ("ResizeObserver" in window) new ResizeObserver(fitView).observe(map);
  else window.addEventListener("resize", fitView);
})();
