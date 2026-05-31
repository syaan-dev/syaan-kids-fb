import { useState, useEffect } from "react";

interface Class {
  id: string;
  name: string;
  description: string;
  childCount: number;
  educatorCount: number;
}

interface Child {
  id: string;
  firstName: string;
  lastName: string;
}

interface Educator {
  id: string;
  name: string;
  email: string;
}

interface ClassDetail extends Class {
  children: Child[];
  educators: Educator[];
}

export default function ClassesPage() {
  const [classes, setClasses] = useState<Class[]>([]);
  const [selected, setSelected] = useState<ClassDetail | null>(null);
  const [allChildren, setAllChildren] = useState<Child[]>([]);
  const [allEducators, setAllEducators] = useState<Educator[]>([]);
  const [role, setRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((j) => setRole(j.user?.role ?? ""));
    loadClasses();
  }, []);

  async function loadClasses() {
    setLoading(true);
    const r = await fetch("/api/classes");
    const j = await r.json();
    setClasses(j.classes ?? []);
    setLoading(false);
  }

  async function selectClass(cls: Class) {
    const r = await fetch(`/api/classes/${cls.id}`);
    const j = await r.json();
    setSelected(j.class ?? null);
    const [cr, ur] = await Promise.all([
      fetch("/api/children").then((x) => x.json()),
      fetch("/api/admin/users").then((x) => x.json()),
    ]);
    setAllChildren(cr.children ?? []);
    setAllEducators(
      (ur.users ?? []).filter((u: any) => u.role === "educator"),
    );
  }

  async function createClass(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const r = await fetch("/api/classes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description }),
    });
    const j = await r.json();
    if (!r.ok) {
      setError(j.error);
      return;
    }
    setName("");
    setDescription("");
    setSuccess("Class created!");
    setTimeout(() => setSuccess(""), 3000);
    loadClasses();
  }

  async function deleteClass(id: string) {
    if (!confirm("Delete this class?")) return;
    await fetch(`/api/classes/${id}`, { method: "DELETE" });
    setSelected(null);
    loadClasses();
  }

  async function addChild(childId: string) {
    if (!selected) return;
    await fetch(`/api/classes/${selected.id}/children`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ childId }),
    });
    selectClass(selected);
  }

  async function removeChild(childId: string) {
    if (!selected) return;
    await fetch(`/api/classes/${selected.id}/children/${childId}`, {
      method: "DELETE",
    });
    selectClass(selected);
  }

  async function addEducator(educatorId: string) {
    if (!selected) return;
    await fetch(`/api/classes/${selected.id}/educators`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ educatorId }),
    });
    selectClass(selected);
  }

  async function removeEducator(educatorId: string) {
    if (!selected) return;
    await fetch(`/api/classes/${selected.id}/educators/${educatorId}`, {
      method: "DELETE",
    });
    selectClass(selected);
  }

  const assignedChildIds = new Set(selected?.children.map((c) => c.id) ?? []);
  const assignedEducatorIds = new Set(
    selected?.educators.map((e) => e.id) ?? [],
  );
  const unassignedChildren = allChildren.filter(
    (c) => !assignedChildIds.has(c.id),
  );
  const unassignedEducators = allEducators.filter(
    (e) => !assignedEducatorIds.has(e.id),
  );

  return (
      <div className="max-w-5xl mx-auto">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">
          Class Management
        </h1>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Class list + create */}
          <div className="lg:col-span-1 space-y-4">
            {role === "admin" && (
              <div className="bg-white rounded-xl shadow p-4">
                <h2 className="font-semibold text-gray-700 mb-3">
                  Create Class
                </h2>
                <form onSubmit={createClass} className="space-y-2">
                  <input
                    className="w-full border rounded-lg px-3 py-2 text-sm"
                    placeholder="Class name *"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                  <input
                    className="w-full border rounded-lg px-3 py-2 text-sm"
                    placeholder="Description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                  {error && <p className="text-red-500 text-xs">{error}</p>}
                  {success && (
                    <p className="text-green-600 text-xs">{success}</p>
                  )}
                  <button
                    type="submit"
                    className="w-full bg-indigo-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-indigo-700"
                  >
                    Create
                  </button>
                </form>
              </div>
            )}

            <div className="bg-white rounded-xl shadow">
              <div className="p-4 border-b">
                <h2 className="font-semibold text-gray-700">Classes</h2>
              </div>
              {loading ? (
                <p className="p-4 text-sm text-gray-500">Loading…</p>
              ) : classes.length === 0 ? (
                <p className="p-4 text-sm text-gray-500">No classes yet.</p>
              ) : (
                <ul className="divide-y">
                  {classes.map((cls) => (
                    <li key={cls.id}>
                      <button
                        onClick={() => selectClass(cls)}
                        className={`w-full text-left px-4 py-3 hover:bg-gray-50 transition ${
                          selected?.id === cls.id ? "bg-indigo-50" : ""
                        }`}
                      >
                        <p className="font-medium text-sm text-gray-900">
                          {cls.name}
                        </p>
                        <p className="text-xs text-gray-500">
                          {cls.childCount} children · {cls.educatorCount}{" "}
                          educators
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Class detail panel */}
          <div className="lg:col-span-2">
            {!selected ? (
              <div className="bg-white rounded-xl shadow p-8 text-center text-gray-400">
                Select a class to manage its members.
              </div>
            ) : (
              <div className="bg-white rounded-xl shadow p-6 space-y-6">
                <div className="flex justify-between items-start">
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">
                      {selected.name}
                    </h2>
                    {selected.description && (
                      <p className="text-sm text-gray-500">
                        {selected.description}
                      </p>
                    )}
                  </div>
                  {role === "admin" && (
                    <button
                      onClick={() => deleteClass(selected.id)}
                      className="text-red-500 hover:text-red-700 text-sm"
                    >
                      Delete class
                    </button>
                  )}
                </div>

                {/* Children */}
                <div>
                  <h3 className="font-semibold text-gray-700 mb-2">
                    Children ({selected.children.length})
                  </h3>
                  <div className="space-y-1 mb-3">
                    {selected.children.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2"
                      >
                        <span className="text-sm">
                          {c.firstName} {c.lastName}
                        </span>
                        {role === "admin" && (
                          <button
                            onClick={() => removeChild(c.id)}
                            className="text-xs text-red-500 hover:text-red-700"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  {(role === "admin" || role === "educator") &&
                    unassignedChildren.length > 0 && (
                      <select
                        className="border rounded-lg px-3 py-2 text-sm"
                        defaultValue=""
                        onChange={(e) => {
                          if (e.target.value) addChild(e.target.value);
                          e.target.value = "";
                        }}
                      >
                        <option value="" disabled>
                          + Add child…
                        </option>
                        {unassignedChildren.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.firstName} {c.lastName}
                          </option>
                        ))}
                      </select>
                    )}
                </div>

                {/* Educators */}
                <div>
                  <h3 className="font-semibold text-gray-700 mb-2">
                    Educators ({selected.educators.length})
                  </h3>
                  <div className="space-y-1 mb-3">
                    {selected.educators.map((e) => (
                      <div
                        key={e.id}
                        className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2"
                      >
                        <div>
                          <p className="text-sm font-medium">{e.name}</p>
                          <p className="text-xs text-gray-500">{e.email}</p>
                        </div>
                        {role === "admin" && (
                          <button
                            onClick={() => removeEducator(e.id)}
                            className="text-xs text-red-500 hover:text-red-700"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  {role === "admin" && unassignedEducators.length > 0 && (
                    <select
                      className="border rounded-lg px-3 py-2 text-sm"
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) addEducator(e.target.value);
                        e.target.value = "";
                      }}
                    >
                      <option value="" disabled>
                        + Add educator…
                      </option>
                      {unassignedEducators.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
  );
}
