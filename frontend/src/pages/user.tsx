// FRONTEND USERS / STUDENTS: Edit the JSX for the students & users table; shared visual styles are in ../index.css.
import { useEffect, useMemo, useState } from "react";
import Sidebar from "./sidebar";
import { apiUrl } from "../config/api";

interface User {
  id: number;
  full_name: string;
  registration_no: string;
  email: string;
  role: string;
  created_at: string;
}

function Users() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  async function loadUsers() {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(apiUrl("/api/users"));

      if (!response.ok) {
        throw new Error("Failed to load students and users.");
      }

      const data = await response.json();

      setUsers(data);

    } catch (err) {
      console.error(err);

      setError(
        "Unable to load students. Make sure the backend is running."
      );

    } finally {
      setLoading(false);
    }
  }


  async function deleteUser(id: number) {

    const confirmed = window.confirm(
      "Are you sure you want to delete this user?"
    );

    if (!confirmed) {
      return;
    }

    try {

      const response = await fetch(
        apiUrl(`/api/users/${id}`),
        {
          method: "DELETE",
        }
      );

      const data = await response.json();

      if (!data.success) {
        alert(data.message);
        return;
      }

      await loadUsers();

    } catch (err) {

      console.error(err);

      alert("Unable to delete user.");

    }
  }


  useEffect(() => {
    loadUsers();
  }, []);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const matchesRole =
        roleFilter === "all" || u.role.toLowerCase() === roleFilter;
      const matchesQuery =
        !q ||
        u.full_name.toLowerCase().includes(q) ||
        u.registration_no.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q);
      return matchesRole && matchesQuery;
    });
  }, [users, search, roleFilter]);


  return (
    <div className="dashboard">
      <Sidebar />

      <main className="main-content">
        <div className="top-bar">
          <span>ETIS · Students &amp; Registered Accounts</span>
          <span className="api-status">{filteredUsers.length} Shown</span>
        </div>

        <div className="users-page">
          <div className="users-container">
            <div className="users-header">
              <div>
                <span className="dashboard-label">
                  ETIS MANAGEMENT
                </span>

                <h1>
                  Students &amp; Users
                </h1>

                <p>
                  View, search, and manage registered students and accounts.
                </p>
              </div>

              <button
                className="refresh-button"
                onClick={loadUsers}
              >
                Refresh
              </button>
            </div>

            <div style={{ display: "flex", gap: "12px", marginBottom: "18px", flexWrap: "wrap" }}>
              <input
                type="text"
                placeholder="Search by name, registration no., or email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{
                  flex: "1 1 240px",
                  padding: "10px 14px",
                  borderRadius: "10px",
                  border: "1px solid #ddd6ca",
                  background: "#fbfaf6",
                  fontSize: "14px",
                }}
              />
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                style={{
                  padding: "10px 14px",
                  borderRadius: "10px",
                  border: "1px solid #ddd6ca",
                  background: "#fbfaf6",
                  fontSize: "14px",
                }}
              >
                <option value="all">All Roles</option>
                <option value="student">Students</option>
                <option value="admin">Admins</option>
                <option value="faculty">Faculty</option>
              </select>
            </div>

            {error && (
              <div className="form-error">
                {error}
              </div>
            )}

            {loading ? (
              <div className="users-empty">
                Loading students...
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="users-empty">
                <h3>
                  No matching records
                </h3>

                <p>
                  {users.length === 0
                    ? "When someone creates an account, they will appear here."
                    : "Try adjusting your search or role filter."}
                </p>
              </div>
            ) : (
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Name</th>
                      <th>Registration No.</th>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Created</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredUsers.map((user) => (
                      <tr key={user.id}>
                        <td>{user.id}</td>
                        <td>
                          <strong>{user.full_name}</strong>
                        </td>
                        <td>{user.registration_no}</td>
                        <td>{user.email}</td>
                        <td>
                          <span className="role-badge">
                            {user.role}
                          </span>
                        </td>
                        <td>{user.created_at}</td>
                        <td>
                          <button
                            className="delete-button"
                            onClick={() => deleteUser(user.id)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

export default Users;