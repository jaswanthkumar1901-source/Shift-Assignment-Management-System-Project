export function Brand({ markOnly = false }) {
  return <span className={markOnly ? "brand brand-only" : "brand"}>
    <img className="brand-mark" src={`${import.meta.env.BASE_URL}shiftboard.svg`} alt="" width="42" height="42" />
    {!markOnly && <span>Shiftboard</span>}
  </span>;
}

export function WorkspaceLoading() {
  return <div className="workspace-loading" role="status">
    <Brand markOnly />
    <p>Preparing your workspace…</p>
    <div className="loading-track" aria-hidden="true"><span /></div>
  </div>;
}
