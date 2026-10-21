
function SoftwareInstallation({ pcs }) {
  return (
    <section className="panel">
      <h2>Software Installation</h2>
      <p>Deploy authorized software to lab computers.</p>

      <div className="form-note">
        Software deployment is not implemented yet.
        Package selection, authorization and client-agent
        installation handling are still required.
      </div>

      <h3>Target PCs: {pcs.length}</h3>
    </section>
  )
}

export default SoftwareInstallation
