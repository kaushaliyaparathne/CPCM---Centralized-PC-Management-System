
function RemoteShutdown({ pcs }) {
  return (
    <section className="panel">
      <h2>Remote Shutdown</h2>
      <p>
        Manage shutdown and restart for authorized computers.
      </p>

      <div className="form-note">
        Remote shutdown/restart is not implemented yet.
        An authorized client agent and secure backend commands
        are required before enabling these actions.
      </div>

      <h3>Registered PCs: {pcs.length}</h3>
    </section>
  )
}

export default RemoteShutdown
