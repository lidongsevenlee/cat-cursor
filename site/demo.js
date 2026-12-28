(() => {
  const pet = document.querySelector('#pet');
  const canvas = pet.querySelector('canvas');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const options = [...document.querySelectorAll('[data-coat]')];
  const tricks = [...document.querySelectorAll('[data-action]')];
  const names = { moka:'moka · 美短', silver:'luka · 银渐层', orange:'橘猫', black:'黑猫' };
  const durations = { pawRight:420, roll:640, sleep:3600 };

  function load(name, onload) {
    const img = new Image();
    img.onload = onload;
    img.src = './frames/' + name + '.webp';
    return img;
  }
  function draw(cv, image, columns, rows, index, ratio, offset = 0) {
    if (!image?.naturalWidth) return;
    const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(devicePixelRatio, 2);
    const g = cv.getContext('2d');
    if (cv.width !== Math.round(w*d) || cv.height !== Math.round(h*d)) {
      cv.width = Math.round(w*d);
      cv.height = Math.round(h*d);
    }
    const sw = image.naturalWidth/columns, sh = image.naturalHeight/rows;
    const width = Math.min(w, h*ratio), height = width/ratio;
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, w, h);
    g.drawImage(image, index%columns*sw, Math.floor(index/columns)*sh, sw, sh,
      (w-width)/2 + w*offset, (h-height)/2, width, height);
  }

  let idle, motion, inView = true, start = -1000, facing = 0, gaze = 0;
  let last = 0, frame = 0, scheduled = false;
  function hero(now) {
    const tap = !reduced.matches && now >= start && now-start < 420;
    facing = reduced.matches ? 0 : facing + (gaze-facing)*.28;
    const follow = Math.abs(facing) > .075;
    const offset = .01+facing*.06;
    if (motion?.naturalWidth && (tap || follow)) {
      const index = tap ? 13+Math.floor((now-start)/35) : Math.round((facing+1)*6);
      draw(canvas, motion, 5, 5, index, 640/586, offset);
    } else {
      draw(canvas, idle, 6, 6, reduced.matches ? 4 : Math.floor(now*36/4000)%36, 640/586, offset);
    }
  }
  function animate(now) {
    scheduled = false;
    if (!inView || document.hidden) return;
    const delay = Math.abs(gaze-facing) > .005 || now-start < 420 ? 30 : 100;
    if (now-last >= delay || reduced.matches || last === 0) { hero(now); last = now; }
    if (!reduced.matches) resume();
  }
  function resume() {
    if (!scheduled) {
      scheduled = true;
      frame = requestAnimationFrame(animate);
    }
  }
  function select(button) {
    const kind = button.dataset.coat;
    start = -1000;
    document.querySelector('#name').textContent = names[kind];
    for (const option of options) option.setAttribute('aria-pressed', option===button);
    idle = load(kind+'-idle', () => hero(performance.now()));
    motion = load(kind+'-move', () => hero(performance.now()));
  }
  options.forEach(button => { button.onclick = () => select(button); });
  select(options[0]);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView) resume();
    else { cancelAnimationFrame(frame); scheduled = false; }
  }).observe(pet);
  document.addEventListener('visibilitychange', resume);
  reduced.addEventListener('change', () => { gaze = 0; resume(); });
  pet.onpointermove = e => {
    const box = pet.getBoundingClientRect();
    gaze = reduced.matches ? 0 : Math.max(-1, Math.min(1, 2*(e.clientX-box.left)/box.width-1));
  };
  pet.onpointerleave = () => { gaze = 0; };
  pet.onclick = () => {
    start = performance.now();
    document.querySelector('#reaction').animate(reduced.matches ? [{opacity:1},{opacity:0}] : [
      {opacity:0,transform:'scale(.3)'},{opacity:1,transform:'translateY(-28px) scale(1.18)'},
      {opacity:0,transform:'translateY(-54px) scale(.85)'}
    ], {duration:850,easing:'ease-out'});
  };

  const faces = load('faces', resize);
  const clips = tricks.map(button => load(button.dataset.action, resize));
  function preview(i, index = 0) {
    draw(tricks[i].querySelector('canvas'), clips[i], 5, 5, index, 486/378);
  }
  function resize() {
    options.forEach((button,i) => draw(button.querySelector('canvas'), faces, 4, 1, i, 1));
    tricks.forEach((_,i) => preview(i));
    hero(performance.now());
  }
  tricks.forEach((button,i) => {
    let request;
    button.onclick = () => {
      cancelAnimationFrame(request);
      if (reduced.matches) return preview(i, button.classList.toggle('alt') ? 9 : 0);
      const start = performance.now();
      function play(now) {
        const progress = Math.max(0,now-start)/durations[button.dataset.action];
        if (progress >= 1) return preview(i);
        preview(i, 1+Math.floor(progress*24));
        request = requestAnimationFrame(play);
      }
      request = requestAnimationFrame(play);
    };
  });
  new ResizeObserver(resize).observe(document.body);
})();
