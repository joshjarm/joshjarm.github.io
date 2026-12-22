(() => {
  const section = document.getElementById('support');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const feed = 'https://raw.githubusercontent.com/joshjarm/joshjarm.github.io/sponsor-data/sponsors.json';
  let visible = false;

  function resetTilt() {
    section.style.removeProperty('--x');
    section.style.removeProperty('--y');
  }
  function sync() {
    const moving = visible && !document.hidden && !reduced.matches
      && document.documentElement.dataset.motion === 'on'
      && !document.querySelector('dialog[open],.desktop-open');
    section.classList.toggle('moving', moving);
    if (!moving) resetTilt();
  }
  section.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || !section.classList.contains('moving')) return;
    const box = section.getBoundingClientRect();
    section.style.setProperty('--x', 2 * (event.clientX - box.left) / box.width - 1);
    section.style.setProperty('--y', 2 * (event.clientY - box.top) / box.height - 1);
  }, {passive:true});
  section.addEventListener('pointerleave', resetTilt);
  section.addEventListener('pointercancel', resetTilt);
  document.addEventListener('portfolio-motion', sync);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
  const overlays = new MutationObserver(sync);
  overlays.observe(document.documentElement, {attributeFilter:['class']});
  document.querySelectorAll('dialog').forEach(d => overlays.observe(d, {attributeFilter:['open']}));
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(section);

  function showGoal({target,percent,title,description}) {
    if (!Number.isSafeInteger(target) || target < 1 || !Number.isFinite(percent) ||
        percent < 0 || percent > 100 || typeof description !== 'string') return;
    // About me already tells the DriveShelf origin story just above this section.
    const copy = description.replace(/^I built DriveShelf for my 50\+ drives\. What’s missing from your setup\? /,'');
    if (copy) section.querySelector('#support-description').textContent = copy;
    const bar = section.querySelector('progress');
    bar.value = percent;
    // Public names exclude private backers. Use GitHub's overall progress,
    // and don't infer counts from a rounded percentage for large targets.
    if (target <= 100) {
      const current = Math.round(target * percent / 100);
      section.querySelector('#goal-count').textContent = current + ' / ' + target;
      bar.setAttribute('aria-valuetext',current+' of '+target+' monthly sponsors');
    } else {
      section.querySelector('#goal-name').textContent = title;
      section.querySelector('#goal-count').textContent = percent + '%';
    }
    section.querySelector('.support-goal').hidden = false;
  }

  function thankSponsors(names) {
    const list = section.querySelector('.support-thanks ul');
    for (const name of names) {
      if (typeof name !== 'string' || !/^[a-z0-9-]{1,39}$/i.test(name)) continue;
      const link = document.createElement('a');
      link.href = 'https://github.com/' + name;
      link.textContent = '@' + name;
      const item = document.createElement('li');
      item.append(link);
      list.append(item);
    }
    if (list.children.length) list.parentElement.hidden = false;
  }

  // Load once near the end of the page. Leave the copy and link usable
  // without JavaScript, on network errors, or if updates have stopped.
  new IntersectionObserver(async ([entry], observer) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    try {
      const response = await fetch(feed, {credentials:'omit',referrerPolicy:'no-referrer'});
      if (!response.ok) return;
      const data = await response.json();
      const age = Date.now() - Date.parse(data.checkedAt);
      if (!Number.isFinite(age) || age > 72 * 3600000) return;
      if (data.goal) showGoal(data.goal);
      if (Array.isArray(data.sponsors)) thankSponsors(data.sponsors);
    } catch { /* The link to GitHub always shows the current goal. */ }
  }, {rootMargin:'1000px'}).observe(section);
})();
