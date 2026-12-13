import { useEffect, useState } from "react";
import { Admin } from "./Admin.js";
import { Storefront } from "./Storefront.js";

export function App() {
  const [path, setPath] = useState(() => window.location.pathname);

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  function navigate(to: string) {
    if (to === window.location.pathname) return;
    window.history.pushState(null, "", to);
    setPath(to);
    window.scrollTo({ top: 0 });
  }

  if (path.startsWith("/store")) {
    return <Storefront path={path} onNavigate={navigate} />;
  }

  return <Admin path={path} onNavigate={navigate} />;
}
