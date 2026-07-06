// Vanilla fixture component: a function returning an HTML string. Static (no hydration).
module.exports = function Home(props) {
  const user = props.user || "Guest";
  const title = props.title || "Vanilla SSR";
  return `<div class="home"><h1>${title}</h1><p>Yo ${user}</p></div>`;
};
