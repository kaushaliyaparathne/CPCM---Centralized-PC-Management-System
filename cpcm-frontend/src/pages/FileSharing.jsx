
function FileSharing({ pcs }) {
  return (
    <section className="panel">
      <h2>File Sharing</h2>
      <p>File distribution between authorized computers.</p>

      <div className="form-note">
        File sharing is not implemented yet.
        Secure transfer and access permissions are required.
      </div>

      <h3>Registered PCs: {pcs.length}</h3>
    </section>
  )
}

export default FileSharing
