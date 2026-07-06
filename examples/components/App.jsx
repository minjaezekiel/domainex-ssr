import { useState } from "react";

/**
 * React demo component.
 *
 * Note the `useState` counter: it is meaningless without hydration. When you
 * load `/react` the button increments — proof that DomainEx server-rendered the
 * markup (great for SEO) *and* rehydrated it into a live React app in the browser.
 */
export default function App(props) {
  const { user = "Guest", title = "React SSR" } = props;
  const [count, setCount] = useState(0);

  return (
    <div className="wrap">
      <h1>{title}</h1>

      <div className="card">
        <p>
          Hello <b>{user}</b> 👋
        </p>

        <p>
          Server-rendered with <code>renderToString()</code>, then hydrated in the
          browser by DomainEx.
        </p>

        <button className="pill" onClick={() => setCount((c) => c + 1)}>
          Clicked {count} time{count === 1 ? "" : "s"}
        </button>

        <div className="row" style={{ marginTop: 14 }}>
          <span className="pill">Framework: React</span>
          <span className="pill">SSR + Hydration</span>
          <span className="pill">Engine: DomainEx</span>
        </div>

        <p style={{ marginTop: 14 }}>
          Try: <a href="/react?user=Ezekiel">/react?user=Ezekiel</a>
        </p>
      </div>

      <div className="card">
        <p>Other routes:</p>
        <ul>
          <li><a href="/vue">/vue</a></li>
          <li><a href="/vanilla">/vanilla</a></li>
        </ul>
      </div>
    </div>
  );
}
