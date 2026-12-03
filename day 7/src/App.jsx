import React, { useEffect, useRef, useState } from "react";
const STORAGE_KEY = "pulseworks.students";
const AUTH_API_URL = (import.meta.env.VITE_API_URL || "http://localhost:3000")
  .replace(/\/$/, "");

const emptyForm = {
  name: "",
  email: "",
  age: "",
};

async function requestAuth(path, options = {}) {
  const hasBody = Object.prototype.hasOwnProperty.call(options, "body");
  let response;
  try {
    response = await fetch(`${AUTH_API_URL}/api/auth${path}`, {
      method: options.method || "GET",
      credentials: "include",
      headers: hasBody ? { "Content-Type": "application/json" } : undefined,
      body: hasBody ? JSON.stringify(options.body) : undefined,
    });
  } catch (networkError) {
    console.error("Could not reach the authentication backend:", networkError);
    throw new Error("Could not reach the backend. Start it with npm start and try again.");
  }

  const data = response.status === 204 ? null : await response.json();
  if (!response.ok) {
    const error = new Error(data?.message || "Authentication request failed.");
    error.status = response.status;
    throw error;
  }

  return data;
}

function toStudent(user) {
  return {
    ...user,
    _id: user._id || crypto.randomUUID(),
    name: user.name || user.fullname || "",
    role: user.role || user.roles || "",
  };
}

function loadStoredStudents() {
  try {
    const storedStudents = window.localStorage.getItem(STORAGE_KEY);
    if (!storedStudents) {
      return { students: [], error: "" };
    }

    const parsedStudents = JSON.parse(storedStudents);
    if (!Array.isArray(parsedStudents)) {
      throw new Error("Stored student data is not a list.");
    }

    const students = parsedStudents
      .filter((student) => student && typeof student === "object")
      .map(toStudent)
      .filter((student) => student.role === "student");

    return { students, error: "" };
  } catch (storageError) {
    console.error("Could not load saved students:", storageError);
    return {
      students: [],
      error: "Could not load saved students from this browser's storage.",
    };
  }
}

function readImageAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error("Could not read the selected image."));
    reader.readAsDataURL(file);
  });
}

function getInitials(name = "") {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function StudentAvatar({ student }) {
  const [imageUnavailable, setImageUnavailable] = useState(false);

  useEffect(() => {
    setImageUnavailable(false);
  }, [student.imageUrl]);

  return (
    <div className="avatar" aria-hidden="true">
      {student.imageUrl && !imageUnavailable ? (
        <img
          src={student.imageUrl}
          alt=""
          onError={() => setImageUnavailable(true)}
        />
      ) : (
        getInitials(student.name)
      )}
    </div>
  );
}

function App() {
  const [storedData] = useState(loadStoredStudents);
  const [students, setStudents] = useState(storedData.students);
  const [form, setForm] = useState(emptyForm);
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState(storedData.error);
  const [success, setSuccess] = useState("");
  const imageInput = useRef(null);
  const [page, setPage] = useState("directory");
  const [authMode, setAuthMode] = useState("signup");
  const [authForm, setAuthForm] = useState({ fullname: "", email: "", password: "" });
  const [authUser, setAuthUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authSuccess, setAuthSuccess] = useState("");
  const [name, setname] = useState("");
  const [age,setage]=useState("");

  localStorage.setItem('name',name);
  localStorage.setItem('age',age);
  localStorage.getItem('name');
  localStorage.getItem('age');


  useEffect(() => {
    if (!selectedImage) {
      setImagePreview("");
      return undefined;
    }

    const preview = URL.createObjectURL(selectedImage);
    setImagePreview(preview);
    return () => URL.revokeObjectURL(preview);
  }, [selectedImage]);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function handleAuthChange(event) {
    const { name, value } = event.target;
    setAuthForm((current) => ({ ...current, [name]: value }));
  }

  async function openStudentAccount() {
    setPage("account");
    setAuthError("");
    setAuthSuccess("");
    setAuthLoading(true);

    try {
      const result = await requestAuth("/me");
      setAuthUser(result.user);
    } catch (requestError) {
      setAuthUser(null);
      if (requestError.status !== 401) {
        setAuthError(requestError.message || "Could not connect to the authentication service.");
      }
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleAuthSubmit(event) {
    event.preventDefault();
    setAuthError("");
    setAuthSuccess("");
    setAuthLoading(true);

    try {
      if (authMode === "signup") {
        await requestAuth("/register", {
          method: "POST",
          body: {
            fullname: authForm.fullname.trim(),
            email: authForm.email.trim(),
            password: authForm.password,
          },
        });
        setAuthMode("login");
        setAuthForm((current) => ({ ...current, fullname: "", password: "" }));
        setAuthSuccess("Account created. Sign in with your email and password.");
      } else {
        const result = await requestAuth("/login", {
          method: "POST",
          body: {
            email: authForm.email.trim(),
            password: authForm.password,
          },
        });
        setAuthUser(result.user);
        setAuthForm({ fullname: "", email: result.user.email, password: "" });
        setAuthSuccess("");
      }
    } catch (requestError) {
      setAuthError(requestError.message || "Could not complete the authentication request.");
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleAuthLogout() {
    setAuthError("");
    setAuthSuccess("");
    setAuthLoading(true);

    try {
      await requestAuth("/logout", { method: "POST" });
      setAuthUser(null);
      setAuthMode("login");
      setAuthForm((current) => ({ ...current, password: "" }));
      setAuthSuccess("You have been signed out.");
    } catch (requestError) {
      setAuthError(requestError.message || "Could not sign out.");
    } finally {
      setAuthLoading(false);
    }
  }

  function resetForm() {
    setForm(emptyForm);
    setSelectedImage(null);
    setEditingId(null);
    if (imageInput.current) {
      imageInput.current.value = "";
    }
  }

  function handleImageChange(event) {
    const file = event.target.files?.[0] || null;
    setError("");

    if (file && !file.type.startsWith("image/")) {
      event.target.value = "";
      setSelectedImage(null);
      setError("Choose an image file.");
      return;
    }

    if (file && file.size > 5 * 1024 * 1024) {
      event.target.value = "";
      setSelectedImage(null);
      setError("The image must be 5 MB or smaller.");
      return;
    }

    setSelectedImage(file);
  }

  function startEditing(student) {
    setEditingId(student._id);
    setForm({
      name: student.name || "",
      email: student.email || "",
      age: student.age === undefined ? "" : String(student.age),
    });
    setSelectedImage(null);
    setError("");
    setSuccess("");
    if (imageInput.current) {
      imageInput.current.value = "";
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function saveStudents(nextStudents) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextStudents));
      setStudents(nextStudents);
      return true;
    } catch (storageError) {
      console.error("Could not save students:", storageError);
      setError("Could not save students in this browser. Its storage may be full or unavailable.");
      return false;
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);

    try {
      const currentStudent = students.find((student) => student._id === editingId);
      const savedStudent = {
        _id: editingId || crypto.randomUUID(),
        name: form.name.trim(),
        email: form.email.trim(),
        age: Number(form.age),
        role: "student",
        imageUrl: selectedImage
          ? await readImageAsDataUrl(selectedImage)
          : currentStudent?.imageUrl || "",
      };
      const nextStudents = editingId
        ? students.map((student) =>
            student._id === editingId ? savedStudent : student
          )
        : [savedStudent, ...students];

      if (!saveStudents(nextStudents)) {
        return;
      }

      setSuccess(editingId ? "Student details updated successfully." : "Student added successfully.");
      resetForm();
    } catch (saveError) {
      console.error("Could not save the selected student image:", saveError);
      setError(saveError.message || "Could not save this student.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(student) {
    setError("");
    setSuccess("");
    setDeletingId(student._id);

    const nextStudents = students.filter((item) => item._id !== student._id);
    if (saveStudents(nextStudents)) {
      setSuccess(`${student.name} was deleted.`);
    }
    setDeletingId(null);
  }

  const displayedImage = imagePreview || (editingId
    ? students.find((student) => student._id === editingId)?.imageUrl
    : "");

  return (
    <main className="page-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Pulseworks home">
          <span className="brand-mark">P</span>
          <span>pulseworks</span>
        </a>
        <nav className="topbar-nav" aria-label="Main navigation">
          <button
            type="button"
            aria-current={page === "directory" ? "page" : undefined}
            onClick={() => setPage("directory")}
          >
            Directory
          </button>
          <button
            type="button"
            aria-current={page === "account" ? "page" : undefined}
            onClick={openStudentAccount}
          >
            Student account
          </button>
        </nav>
      </header>

      {page === "account" ? (
        <section className="account-area" aria-labelledby="account-title">
          <div className="panel account-card">
            <div className="panel-heading">
              <div className="heading-icon" aria-hidden="true">♙</div>
              <div>
                <h1 id="account-title">
                  {authUser ? `Welcome, ${authUser.fullname}` : "Student account"}
                </h1>
                <p>
                  {authUser
                    ? "Your account is signed in."
                    : "Create an account or sign in to your student profile."}
                </p>
              </div>
            </div>

            {authError && <div className="notice error-notice" role="alert">{authError}</div>}
            {authSuccess && <div className="notice success-notice" role="status">{authSuccess}</div>}
            {authLoading && <p className="account-loading" role="status">Checking your account...</p>}

            {authUser ? (
              <div className="account-profile">
                <p><strong>Email</strong><span>{authUser.email}</span></p>
                <p><strong>Role</strong><span className="role-badge">{authUser.roles}</span></p>
                <button
                  className="submit-button"
                  type="button"
                  onClick={handleAuthLogout}
                  disabled={authLoading}
                >
                  {authLoading ? "Signing out..." : "Sign out"}
                </button>
              </div>
            ) : (
              <>
                <div className="auth-tabs" role="group" aria-label="Account action">
                  <button
                    className={authMode === "signup" ? "auth-tab active" : "auth-tab"}
                    type="button"
                    aria-pressed={authMode === "signup"}
                    onClick={() => {
                      setAuthMode("signup");
                      setAuthError("");
                      setAuthSuccess("");
                    }}
                  >
                    Create account
                  </button>
                  <button
                    className={authMode === "login" ? "auth-tab active" : "auth-tab"}
                    type="button"
                    aria-pressed={authMode === "login"}
                    onClick={() => {
                      setAuthMode("login");
                      setAuthError("");
                      setAuthSuccess("");
                    }}
                  >
                    Sign in
                  </button>
                </div>

                <form onSubmit={handleAuthSubmit}>
                  {authMode === "signup" && (
                    <>
                      <label htmlFor="auth-fullname">Full name</label>
                      <input
                        id="auth-fullname"
                        name="fullname"
                        type="text"
                        autoComplete="name"
                        minLength="3"
                        value={authForm.fullname}
                        onChange={handleAuthChange}
                        required
                      />
                    </>
                  )}
                  <label htmlFor="auth-email">Email address</label>
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={authForm.email}
                    onChange={handleAuthChange}
                    required
                  />
                  <label htmlFor="auth-password">Password</label>
                  <input
                    id="auth-password"
                    name="password"
                    type="password"
                    autoComplete={authMode === "signup" ? "new-password" : "current-password"}
                    minLength={authMode === "signup" ? 8 : undefined}
                    value={authForm.password}
                    onChange={handleAuthChange}
                    required
                  />
                  <button className="submit-button" type="submit" disabled={authLoading}>
                    {authLoading
                      ? "Please wait..."
                      : authMode === "signup"
                        ? "Create student account"
                        : "Sign in"}
                    {!authLoading && <span aria-hidden="true">→</span>}
                  </button>
                </form>
                <p className="account-hint">
                  Passwords are hashed and checked by the backend. Your signed-in session
                  is kept in an HttpOnly cookie.
                </p>
              </>
            )}
          </div>
        </section>
      ) : (
        <>
      <section className="intro">
        <div>
          <p className="eyebrow">YOUR CLASSROOM, IN ONE PLACE</p>
          <h1>Student management</h1>
          <p className="intro-copy">
            Add students, update their details, and keep profiles up to date.
          </p>
        </div>
        <div className="member-count" aria-live="polite">
          <span className="count-icon" aria-hidden="true">✳</span>
          <span>
            <strong>{students.length}</strong>
            <small>{students.length === 1 ? "student" : "students"}</small>
          </span>
        </div>
      </section>

      <div className="dashboard">
        <section className="panel form-panel" aria-labelledby="form-title">
          <div className="panel-heading">
            <div className="heading-icon" aria-hidden="true">
              {editingId ? "✎" : "+"}
            </div>
            <div>
              <h2 id="form-title">
                {editingId ? "Edit student" : "Add a student"}
              </h2>
              <p>
                {editingId
                  ? "Update the student profile details."
                  : "Fill in the details to create a student profile."}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            <label htmlFor="name">Full name</label>
            <input
              id="name"
              name="name"
              type="text"
              placeholder="Enter student's name"
              autoComplete="name"
              minLength="3"
              value={form.name}
              onChange={handleChange}
              required
            />

            <label htmlFor="email">Email address</label>
            <input
              id="email"
              name="email"
              type="email"
              placeholder="Enter student's email"
              autoComplete="email"
              value={form.email}
              onChange={handleChange}
              required
            />

            <label htmlFor="age">Age</label>
            <input
              id="age"
              name="age"
              type="number"
              placeholder="Enter age"
              min="1"
              max="120"
              value={form.age}
              onChange={handleChange}
              required
            />

            <label htmlFor="image">Profile image</label>
            <input
              ref={imageInput}
              id="image"
              name="image"
              type="file"
              accept="image/*"
              onChange={handleImageChange}
            />
            {displayedImage && (
              <div className="image-preview">
                <img src={displayedImage} alt="Student profile preview" />
                <span>{selectedImage ? "New image selected" : "Current profile image"}</span>
              </div>
            )}
            <p className="upload-hint">Image files up to 5 MB. Optional when editing.</p>

            <button className="submit-button" type="submit" disabled={saving}>
              {saving
                ? editingId
                  ? "Saving changes..."
                  : "Adding student..."
                : editingId
                  ? "Save changes"
                  : "Add student"}
              {!saving && <span aria-hidden="true">→</span>}
            </button>
            {editingId && (
              <button
                className="cancel-button"
                type="button"
                onClick={resetForm}
                disabled={saving}
              >
                Cancel editing
              </button>
            )}
          </form>

          <p className="form-note">
            <span aria-hidden="true">⌑</span> Saved only in this browser; not synced to other devices.
          </p>
        </section>

        <section className="panel users-panel" aria-labelledby="students-title">
          <div className="users-heading">
            <div>
              <p className="eyebrow">EVERYONE AT A GLANCE</p>
              <h2 id="students-title">All students</h2>
            </div>
            <span className="list-count">{students.length}</span>
          </div>

          {error && (
            <div className="notice error-notice" role="alert">{error}</div>
          )}
          {success && (
            <div className="notice success-notice" role="status">{success}</div>
          )}

          {students.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon" aria-hidden="true">♧</div>
              <h3>No students yet</h3>
              <p>New student profiles will appear here.</p>
            </div>
          ) : (
            <ul className="user-list">
              {students.map((student) => (
                <li className="user-card" key={student._id}>
                  <StudentAvatar student={student} />
                  <div className="user-details">
                    <h3>{student.name}</h3>
                    <p>{student.email}</p>
                    <div className="user-meta">
                      <span className="role-badge">Student</span>
                      <span>{student.age} years</span>
                    </div>
                  </div>
                  <div className="student-actions">
                    <button
                      className="edit-button"
                      type="button"
                      aria-label={`Edit ${student.name}`}
                      disabled={deletingId !== null || saving}
                      onClick={() => startEditing(student)}
                    >
                      Edit
                    </button>
                    <button
                      className="delete-button"
                      type="button"
                      aria-label={`Delete ${student.name}`}
                      disabled={deletingId !== null || saving}
                      onClick={() => handleDelete(student)}
                    >
                      {deletingId === student._id ? "..." : "Delete"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
        </>
      )}

      <footer className="page-footer">
        <span>Pulseworks student directory</span>
        <span>Every student, all in one place.</span>
      </footer>
    </main>
  );
}

export default App;
