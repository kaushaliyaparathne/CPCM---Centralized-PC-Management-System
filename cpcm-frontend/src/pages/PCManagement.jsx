
function PCManagement({ pcs = [], loading = false }) {
  return (
    <section className="space-y-6 bg-cpcm-background p-4 sm:p-6">
      {/* Page Header */}
      <div>
        <h2 className="text-2xl font-bold text-cpcm-navy">
          PC Management
        </h2>
        <p className="mt-2 text-sm text-cpcm-muted">
          View and manage registered computer details.
        </p>
      </div>

      {/* PC Table Panel */}
      <div className="overflow-hidden rounded-xl border border-cpcm-border bg-white shadow-sm">
        <div className="flex flex-col gap-2 border-b border-cpcm-border px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-lg font-bold text-cpcm-navy">
              Registered PCs
            </h3>
            <p className="mt-1 text-sm text-cpcm-muted">
              Computer inventory and connection status.
            </p>
          </div>

          <span className="w-fit rounded-full bg-blue-50 px-3 py-1 text-sm font-semibold text-cpcm-blue">
            Total PCs: {pcs.length}
          </span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-3 px-5 py-12">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-cpcm-border border-t-cpcm-blue" />
            <p className="text-sm text-cpcm-muted">
              Loading PC details...
            </p>
          </div>
        ) : pcs.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-2xl text-cpcm-blue">
              ▣
            </div>
            <h3 className="font-semibold text-cpcm-navy">
              No PCs registered yet
            </h3>
            <p className="mt-2 text-sm text-cpcm-muted">
              Registered computers will appear here.
            </p>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[650px] border-collapse text-left text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-cpcm-muted">
                    PC Name
                  </th>
                  <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-cpcm-muted">
                    IP Address
                  </th>
                  <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-cpcm-muted">
                    Location
                  </th>
                  <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-cpcm-muted">
                    Status
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-cpcm-border">
                {pcs.map((pc, index) => {
                  const status = String(
                    pc.status || 'Unknown'
                  ).toLowerCase()

                  const statusStyle =
                    status === 'online'
                      ? 'bg-green-50 text-cpcm-green'
                      : status === 'offline'
                        ? 'bg-red-50 text-cpcm-red'
                        : 'bg-gray-100 text-gray-600'

                  const statusDot =
                    status === 'online'
                      ? 'bg-cpcm-green'
                      : status === 'offline'
                        ? 'bg-cpcm-red'
                        : 'bg-gray-400'

                  return (
                    <tr
                      key={pc.id ?? pc.pc_name ?? index}
                      className="transition hover:bg-blue-50/40"
                    >
                      <td className="px-5 py-4 font-semibold text-cpcm-text">
                        {pc.pc_name || 'Unnamed PC'}
                      </td>

                      <td className="px-5 py-4 text-cpcm-muted">
                        {pc.ip_address || '—'}
                      </td>

                      <td className="px-5 py-4 text-cpcm-muted">
                        {pc.location || '—'}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusStyle}`}
                        >
                          <span
                            className={`h-2 w-2 rounded-full ${statusDot}`}
                          />
                          {pc.status || 'Unknown'}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}

export default PCManagement
