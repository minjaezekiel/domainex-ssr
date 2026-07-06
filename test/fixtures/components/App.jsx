// React fixture component used by the renderer + e2e tests.
export default function App(props) {
  const { user = "Guest", title = "React SSR" } = props;
  return (
    <div className="app">
      <h1>{title}</h1>
      <p>Hello {user}</p>
    </div>
  );
}
