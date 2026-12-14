import { useEffect, useState } from "react";

// A load function changes identity when its route parameters or session change.
export function useResource(load) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve().then(() => load(controller.signal)).then(
      data => { if (!controller.signal.aborted) setResult({ load, version, data }); },
      error => { if (!controller.signal.aborted) setResult({ load, version, error }); },
    );
    return () => controller.abort();
  }, [load, version]);
  const current = result?.load === load && result.version === version ? result : null;
  return { ...current, loading: !current, reload: () => setVersion(value => value + 1) };
}
