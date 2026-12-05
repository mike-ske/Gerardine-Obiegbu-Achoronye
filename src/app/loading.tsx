export default function Loading() {
  return (
    <div className="admin-route-loading" role="status" aria-live="polite">
      <div className="admin-loader-card">
        <span className="admin-loader-orbit" aria-hidden="true"><i /><i /><i /></span>
        <div><b>Loading your page</b><span>Please wait a moment</span></div>
      </div>
    </div>
  );
}
