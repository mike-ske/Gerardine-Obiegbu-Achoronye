export default function AdminLoading() {
  return (
    <div className="admin-route-loading" role="status" aria-live="polite">
      <div className="admin-loader-card">
        <span className="admin-loader-orbit" aria-hidden="true"><i /><i /><i /></span>
        <div><b>Preparing your workspace</b><span>Securely loading bookstore data</span></div>
      </div>
    </div>
  );
}
