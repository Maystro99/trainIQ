// The feature descriptions, page layout and scroll effects.

const FEATURES = [
  {
    id: "signup",
    nav: "Sign up",
    title: "Secure sign up with email code",
    text: "Create an account, then confirm your email with a 6-digit code before anything is saved.",
    try: "Use a letters-only username and a strong password, then enter the code from the demo inbox.",
    how: [
      "The Go API hashes the password with bcrypt and keeps the registration in memory until it is verified.",
      "The code is random, stored only as a hash, expires after 90 seconds and locks after 5 wrong tries.",
      "Login sets an HttpOnly session cookie for 24 hours; the database stores only a digest of the token.",
    ],
  },
  {
    id: "profile",
    nav: "Plan builder",
    title: "A plan built from your profile",
    text: "Four short steps turn your body, goal and schedule into daily macros and a weekly split.",
    try: "Change your goal or training days and create the profile. The other phones update.",
    how: [
      "BMR uses lean body mass, or the height and age formula when body fat is 0.",
      "BMR × activity level, then −400 kcal to lose or +400 to gain. Protein and fat follow lean mass; carbs fill the rest.",
      "Profile, plans, days and exercises are saved in one database transaction.",
    ],
  },
  {
    id: "home",
    nav: "Home",
    tab: "Home",
    title: "Your day at a glance",
    text: "Today's session, your week, your macro targets and how close you are to your goal.",
    try: "Log a new weight and watch your goal progress move.",
    how: [
      "Built with React Native and Expo, so one codebase runs on Android, iOS and web.",
      "Plan, schedule and logs load in parallel, so one failure doesn't blank the dashboard.",
      "Server and app both use UTC dates, so a log lands on the same day everywhere.",
    ],
  },
  {
    id: "plan",
    nav: "Workouts",
    tab: "Plan",
    title: "Weekly plan and set logging",
    text: "See every day of your split, open an exercise and record sets, reps and weight.",
    try: "Save a set, then save the same set number with different reps.",
    how: [
      "Each focus area maps to muscle groups, with exercises picked for gym or home plus a cardio block.",
      "Strength work is prescribed as 3 sets of 8–12 reps with 90 seconds rest.",
      "A saved set can't be overwritten, so your history stays accurate.",
    ],
  },
  {
    id: "library",
    nav: "Library",
    tab: "Plan",
    title: "Exercise library",
    text: "Gym and home exercises by muscle group, with technique notes and video demos. This demo shows a small sample.",
    try: "Switch between Gym and Home, pick a muscle group and open a demo.",
    how: [
      "The full catalog is defined in Go and seeded into MySQL at startup.",
      "The app pages through it with an ID cursor instead of loading everything at once.",
      "Loaded exercises are cached for 5 minutes to avoid repeat requests.",
    ],
  },
  {
    id: "progress",
    nav: "Progress",
    tab: "Progress",
    title: "Progress you can see",
    text: "A weight trend against your target, workout count and training minutes.",
    try: "Change the date range, then log a check-in.",
    how: [
      "Logs are fetched in pages, newest first, only as far back as the chosen range.",
      "Goal progress compares your starting weight, latest check-in and target.",
      "The chart shows the latest check-in of each day.",
    ],
  },
  {
    id: "kito",
    nav: "KITO",
    tab: "KITO",
    title: "KITO, your AI coach",
    text: "Ask about training, food or progress and get answers based on your own plan and logs.",
    try: "Ask a suggested question, then something off-topic. This demo uses scripted replies.",
    how: [
      "The backend sends a read-only snapshot of your data and recent messages to an OpenAI model (gpt-5.4-mini).",
      "A system prompt keeps KITO on fitness and health and refuses medical advice.",
      "Limited to 30 messages an hour, and the AI cannot change your data.",
    ],
  },
];

const TABS = {
  Home: "home",
  Plan: "plan",
  Progress: "progress",
  KITO: "kito",
  Profile: "profile",
};

const tabBar = (active) => `
  <nav class="tabs">
    ${Object.entries(TABS)
      .map(
        ([label, id]) =>
          `<a href="#${id}" class="${label === active ? "on" : ""}">${label}</a>`,
      )
      .join("")}
  </nav>`;

const featureSection = (feature, index) => `
  <section class="feature" id="${feature.id}">
    <div class="feature-inner">
      <div class="stage">
        <div class="iphone">
          <div class="screen">
            <div class="island"></div>
            <div class="status"><span>9:41</span><span aria-hidden="true">▮▮▮ ▰</span></div>
            <div class="app" id="app-${feature.id}"></div>
            ${feature.tab ? tabBar(feature.tab) : ""}
          </div>
        </div>
      </div>
      <div class="about">
        <span class="num">FEATURE ${index + 1} OF ${FEATURES.length}</span>
        <h2>${feature.title}</h2>
        <p>${feature.text}</p>
        <div class="try"><b>Try it:</b> ${feature.try}</div>
        <div class="how">
          <h3>How I built it</h3>
          <ul>${feature.how.map((point) => `<li>${point}</li>`).join("")}</ul>
        </div>
      </div>
    </div>
  </section>`;

function watchScrolling() {
  // Animate each section the first time it comes into view.
  const reveal = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        target.classList.add("seen");
        render(target.id, { enter: true });
        reveal.unobserve(target);
      }
    },
    { threshold: 0.2 },
  );
  const footer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("seen");
      footer.disconnect();
    },
    { threshold: 0.3 },
  );
  footer.observe(document.getElementById("footer"));

  // Highlight the section in the middle of the window.
  const highlight = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        document
          .querySelector(`#nav a[href="#${target.id}"]`)
          .classList.toggle("on", isIntersecting);
      }
    },
    { rootMargin: "-50% 0px -50% 0px" },
  );
  document.querySelectorAll(".feature").forEach((section) => {
    reveal.observe(section);
    highlight.observe(section);
  });
}

function start() {
  const features = document.getElementById("features");
  features.innerHTML = FEATURES.map(featureSection).join("");
  document.getElementById("nav").innerHTML = FEATURES.map(
    (f) => `<a href="#${f.id}">${f.nav}</a>`,
  ).join("");

  bindPhoneEvents(features);
  renderAll();
  watchScrolling();
  startMasthead();
}

start();
