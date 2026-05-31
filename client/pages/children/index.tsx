import { useEffect, useState } from "react";

interface Guardian {
  id?: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  relationship: string;
}

interface Child {
  id: string;
  firstName: string;
  lastName: string;
  dob?: string;
  allergies?: string;
  classId?: string;
  guardians?: Guardian[];
}

interface ClassItem {
  id: string;
  name: string;
}

const RELATIONSHIPS = ["mother", "father", "guardian", "grandparent", "other"];

const emptyGuardian = (): Guardian => ({
  name: "", email: "", phone: "", address: "", relationship: "guardian",
});

export default function ChildrenPage() {
  const [children, setChildren] = useState<Child[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [role, setRole] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Child form state
  const [form, setForm] = useState({
    firstName: "", lastName: "", dob: "", allergies: "", classId: "",
  });
  const [guardians, setGuardians] = useState<Guardian[]>([emptyGuardian()]);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((j) => setRole(j.user?.role ?? ""));
    loadChildren();
    fetch("/api/classes").then((r) => r.json()).then((j) => setClasses(j.classes || []));
  }, []);

  async function loadChildren() {
    const res = await fetch("/api/children");
    const j = await res.json();
    if (j.error) setError(j.error);
    else setChildren(j.children || []);
  }

  function updateGuardian(idx: number, field: keyof Guardian, value: string) {
    setGuardians((prev) => prev.map((g, i) => i === idx ? { ...g, [field]: value } : g));
  }

  function addGuardian() {
    setGuardians((prev) => [...prev, emptyGuardian()]);
  }

  function removeGuardian(idx: number) {
    setGuardians((prev) => prev.filter((_, i) => i !== idx));
  }

  function resetForm() {
    setForm({ firstName: "", lastName: "", dob: "", allergies: "", classId: "" });
    setGuardians([emptyGuardian()]);
    setShowForm(false);
    setError("");
    setSuccess("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const validGuardians = guardians.filter((g) => g.name && g.email);
    const res = await fetch("/api/children", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, guardians: validGuardians }),
    });
    const j = await res.json();
    if (!res.ok) { setError(j.error || "Failed to create child"); return; }
    setSuccess(`${j.child.firstName} added successfully!`);
    await loadChildren();
    resetForm();
  }

  async function unlinkGuardian(childId: string, guardianId: string) {
    if (!confirm("Remove this guardian link?")) return;
    await fetch(`/api/children/${childId}/guardians/${guardianId}`, { method: "DELETE" });
    loadChildren();
  }

  const canManage = role === "admin" || role === "educator";

  return (
    <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Children</h1>
            <p className="text-gray-500 text-sm">{children.length} registered</p>
          </div>
          {canManage && (
            <button
              onClick={() => { setShowForm(!showForm); if (showForm) resetForm(); }}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm"
            >
              {showForm ? "Cancel" : "+ Add Child"}
            </button>
          )}
        </div>

        {error && <div className="mb-4 p-3 bg-red-50 text-red-700 rounded-lg text-sm">{error}</div>}
        {success && <div className="mb-4 p-3 bg-green-50 text-green-700 rounded-lg text-sm">{success}</div>}

        {/* ── CREATE FORM ── */}
        {showForm && canManage && (
          <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-sm p-6 mb-6 space-y-6">
            {/* Child details */}
            <div>
              <h2 className="text-base font-semibold text-gray-800 mb-3 flex items-center gap-2">
                <span className="bg-indigo-100 text-indigo-700 rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold">1</span>
                Child Information
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">First Name *</label>
                  <input className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none" required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Last Name</label>
                  <input className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Date of Birth</label>
                  <input type="date" className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Class</label>
                  <select className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none" value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })}>
                    <option value="">— Not assigned —</option>
                    {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Allergies / Medical Notes</label>
                  <input className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none" placeholder="None" value={form.allergies} onChange={(e) => setForm({ ...form, allergies: e.target.value })} />
                </div>
              </div>
            </div>

            {/* Guardian details */}
            <div>
              <h2 className="text-base font-semibold text-gray-800 mb-3 flex items-center gap-2">
                <span className="bg-indigo-100 text-indigo-700 rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold">2</span>
                Parent / Guardian Information
              </h2>
              <p className="text-xs text-gray-400 mb-3">A login account will be created automatically for each new guardian email address.</p>

              {guardians.map((g, idx) => (
                <div key={idx} className="border rounded-xl p-4 mb-3 relative bg-gray-50">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-medium text-gray-600">Guardian {idx + 1}</span>
                    {guardians.length > 1 && (
                      <button type="button" onClick={() => removeGuardian(idx)} className="text-xs text-red-500 hover:text-red-700">✕ Remove</button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Full Name *</label>
                      <input className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none bg-white" placeholder="e.g. Jane Smith" value={g.name} onChange={(e) => updateGuardian(idx, "name", e.target.value)} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Email Address *</label>
                      <input type="email" className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none bg-white" placeholder="jane@example.com" value={g.email} onChange={(e) => updateGuardian(idx, "email", e.target.value)} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Phone Number</label>
                      <input type="tel" className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none bg-white" placeholder="+1 234 567 8900" value={g.phone} onChange={(e) => updateGuardian(idx, "phone", e.target.value)} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Relationship</label>
                      <select className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none bg-white capitalize" value={g.relationship} onChange={(e) => updateGuardian(idx, "relationship", e.target.value)}>
                        {RELATIONSHIPS.map((r) => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-gray-600 mb-1">Home Address</label>
                      <input className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none bg-white" placeholder="123 Main St, City, Postcode" value={g.address} onChange={(e) => updateGuardian(idx, "address", e.target.value)} />
                    </div>
                  </div>
                </div>
              ))}

              <button type="button" onClick={addGuardian} className="text-sm text-indigo-600 hover:text-indigo-800 font-medium">
                + Add another guardian
              </button>
            </div>

            <div className="flex gap-3">
              <button type="submit" className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm font-medium">
                Save Child & Guardians
              </button>
              <button type="button" onClick={resetForm} className="px-6 py-2 border rounded-lg hover:bg-gray-50 text-sm">
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* ── CHILDREN LIST ── */}
        <div className="space-y-3">
          {children.length === 0 ? (
            <div className="bg-white rounded-xl p-12 text-center text-gray-400">
              <p className="text-4xl mb-2">👦</p>
              <p>No children registered yet.</p>
            </div>
          ) : (
            children.map((c) => (
              <div key={c.id} className="bg-white rounded-xl shadow-sm overflow-hidden">
                <button
                  className="w-full px-6 py-4 text-left hover:bg-gray-50 transition-colors"
                  onClick={() => setExpandedId(expandedId === c.id ? null : c.id)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-indigo-100 rounded-full flex items-center justify-center text-sm font-bold text-indigo-700">
                        {(c.firstName || "")[0]}{(c.lastName || "")[0]}
                      </div>
                      <div>
                        <p className="font-semibold text-gray-900">{c.firstName} {c.lastName}</p>
                        <p className="text-xs text-gray-400">
                          {c.dob ? `DOB: ${c.dob.slice(0, 10)}` : "No DOB"} · {c.guardians?.length || 0} guardian{(c.guardians?.length || 0) !== 1 ? "s" : ""}
                          {c.classId && classes.find((cl) => cl.id === c.classId) && (
                            <span className="ml-2 bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded-full">{classes.find((cl) => cl.id === c.classId)?.name}</span>
                          )}
                        </p>
                      </div>
                    </div>
                    <span className="text-gray-400 text-sm">{expandedId === c.id ? "▲" : "▼"}</span>
                  </div>
                </button>

                {expandedId === c.id && (
                  <div className="border-t px-6 py-4 bg-gray-50">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4 text-sm">
                      <div><span className="text-gray-400 text-xs block">DOB</span>{c.dob?.slice(0, 10) || "—"}</div>
                      <div><span className="text-gray-400 text-xs block">Allergies</span>{c.allergies || "None"}</div>
                    </div>

                    <h4 className="text-sm font-semibold text-gray-700 mb-2">Guardians</h4>
                    {!c.guardians?.length ? (
                      <p className="text-sm text-gray-400 mb-2">No guardians linked.</p>
                    ) : (
                      <div className="space-y-2 mb-2">
                        {c.guardians.map((g) => (
                          <div key={g.id} className="flex items-start justify-between bg-white rounded-lg p-3 border">
                            <div className="text-sm">
                              <p className="font-medium text-gray-800">{g.name} <span className="text-xs bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full ml-1 capitalize">{g.relationship}</span></p>
                              <p className="text-gray-500">{g.email}{g.phone && ` · ${g.phone}`}</p>
                              {g.address && <p className="text-gray-400 text-xs">{g.address}</p>}
                            </div>
                            {role === "admin" && (
                              <button onClick={() => unlinkGuardian(c.id, g.id!)} className="text-xs text-red-400 hover:text-red-600 ml-3">unlink</button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
    </div>
  );
}

