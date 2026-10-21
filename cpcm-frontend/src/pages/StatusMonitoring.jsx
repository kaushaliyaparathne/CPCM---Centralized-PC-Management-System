
function StatusMonitoring({
  pcs,
  onlineCount,
  offlineCount,
  unknownCount,
}) {
  return (
    <section className="panel">
      <h2>Status Monitoring</h2>
      <p>Current status information available in the database.</p>

      <div className="stats">
        <div className="stat-card">
          <p>Online</p>
          <h2>{onlineCount}</h2>
        </div>
        <div className="stat-card">
          <p>Offline</p>
          <h2>{offlineCount}</h2>
        </div>
        <div className="stat-card">
          <p>Unknown</p>
          <h2>{unknownCount}</h2>
        </div>
      </div>

      <p>Total registered PCs: {pcs.length}</p>
    </section>
  )
}

export default StatusMonitoring
