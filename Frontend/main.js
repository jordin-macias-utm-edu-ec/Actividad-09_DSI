// Importar funciones de Firebase
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { 
    getAuth, 
    createUserWithEmailAndPassword, 
    signInWithEmailAndPassword, 
    signOut, 
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { 
    getFirestore, 
    collection, 
    addDoc, 
    doc, 
    getDoc,
    setDoc, 
    deleteDoc, 
    onSnapshot,
    query,
    serverTimestamp,
    orderBy
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

// --- CONFIGURACIÓN E INICIALIZACIÓN ---

const firebaseConfig = {
    apiKey: "AIzaSyB7EMKWF2Nhs_SCWJH2kQ2xMJyy_3RV1hk",
    authDomain: "inventariojorma.firebaseapp.com",
    projectId: "inventariojorma",
    storageBucket: "inventariojorma.firebasestorage.app",
    messagingSenderId: "561963694601",
    appId: "1:561963694601:web:57e02992684211b96f16d8"
};

const appId = 'inventariojorma';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let currentUser = null;
let usersUnsubscribe = null;

// --- LÓGICA DE AUTENTICACIÓN ---

onAuthStateChanged(auth, async (user) => {
    document.getElementById('loading-view').style.display = 'none';
    if (user) {
        currentUser = user;
        document.getElementById('user-email-display').textContent = user.email;
        showView('main-content');
        navigateTo('dashboard-view');
        listenToUsers();
    } else {
        currentUser = null;
        showView('auth-view');
        if (usersUnsubscribe) usersUnsubscribe();
    }
});

document.getElementById('register-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('register-name').value;
    const email = document.getElementById('register-email').value;
    const password = document.getElementById('register-password').value;

    try {
        await createUserWithEmailAndPassword(auth, email, password);
        showAlert("Registro Exitoso", `Bienvenido, ${name}. Ahora puedes iniciar sesión.`);
        showLoginForm();
    } catch (error) {
        showAlert("Error de Registro", getFirebaseErrorMessage(error));
    }
});

document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    try {
        await signInWithEmailAndPassword(auth, email, password);
    } catch (error) {
        showAlert("Error de Inicio de Sesión", getFirebaseErrorMessage(error));
    }
});

document.getElementById('logout-button').addEventListener('click', () => signOut(auth));

// --- LÓGICA DE FIRESTORE (CRUD) ---

function getCollectionPath(collectionName) {
    if (!currentUser) throw new Error("Usuario no autenticado.");
    return `artifacts/${appId}/users/${currentUser.uid}/${collectionName}`;
}

function listenToUsers() {
    if (usersUnsubscribe) usersUnsubscribe();
    const usersCollection = collection(db, getCollectionPath('users_data'));
    const q = query(usersCollection, orderBy("nombre"));
    usersUnsubscribe = onSnapshot(q, (snapshot) => {
        const users = [];
        snapshot.forEach(doc => users.push({ id: doc.id, ...doc.data() }));
        renderUsersTable(users);
        updateDashboard(users);
    }, (error) => {
        showAlert("Error de Base de Datos", "No se pudieron cargar los usuarios.");
    });
}

document.getElementById('user-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const userId = document.getElementById('user-id').value;
    const userData = {
        nombre: document.getElementById('user-name').value,
        email: document.getElementById('user-email').value,
        edad: parseInt(document.getElementById('user-age').value),
        puesto: document.getElementById('user-position').value
    };

    try {
        if (userId) { // Actualizar
            const userRef = doc(db, getCollectionPath('users_data'), userId);
            await setDoc(userRef, { ...userData, fechaActualizacion: serverTimestamp() }, { merge: true });
            showAlert("Éxito", "Usuario actualizado correctamente.");
        } else { // Crear
            await addDoc(collection(db, getCollectionPath('users_data')), {
                ...userData,
                fechaCreacion: serverTimestamp(),
            });
            showAlert("Éxito", "Usuario agregado correctamente.");
        }
        closeUserModal();
    } catch (error) {
        showAlert("Error", "No se pudo guardar el usuario.");
    }
});

async function deleteUser(userId, userName) {
    showConfirm(
        'Confirmar Eliminación',
        `¿Estás seguro de que quieres eliminar a ${userName}?`,
        async () => {
            try {
                await deleteDoc(doc(db, getCollectionPath('users_data'), userId));
                showAlert("Éxito", "Usuario eliminado.");
            } catch (error) {
                showAlert("Error", "No se pudo eliminar el usuario.");
            }
        }
    );
}

// --- RENDERIZADO Y MANIPULACIÓN DEL DOM ---

function renderUsersTable(users) {
    const tbody = document.getElementById('users-table-body');
    tbody.innerHTML = '';
    if (users.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="text-center py-4 text-gray-500">No hay usuarios registrados.</td></tr>`;
        return;
    }
    users.forEach(u => {
        const row = `
            <tr class="hover:bg-gray-50">
                <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">${u.nombre}</td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-700">${u.email}</td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-700">${u.edad}</td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-700">${u.puesto}</td>
                <td class="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <button class="edit-btn text-indigo-600 hover:text-indigo-900 mr-3" data-id="${u.id}">Editar</button>
                    <button class="delete-btn text-red-600 hover:text-red-900" data-id="${u.id}" data-name="${u.nombre}">Eliminar</button>
                </td>
            </tr>
        `;
        tbody.innerHTML += row;
    });

    tbody.querySelectorAll('.edit-btn').forEach(btn => btn.addEventListener('click', (e) => openEditUserModal(e.target.dataset.id)));
    tbody.querySelectorAll('.delete-btn').forEach(btn => btn.addEventListener('click', (e) => deleteUser(e.target.dataset.id, e.target.dataset.name)));
}

function updateDashboard(users) {
    document.getElementById('total-users').textContent = users.length;
}

// --- MANEJO DE VISTAS Y MODALES ---

function showView(viewId) {
    document.querySelectorAll('.view').forEach(v => v.style.display = 'none');
    document.getElementById(viewId).style.display = 'block';
}

function navigateTo(pageId) {
    document.querySelectorAll('.page-view').forEach(p => p.style.display = 'none');
    document.getElementById(pageId).style.display = 'block';
    
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('bg-indigo-100', 'text-indigo-700');
        link.classList.add('text-gray-500', 'hover:bg-gray-100');
        if (link.dataset.view === pageId) {
            link.classList.add('bg-indigo-100', 'text-indigo-700');
            link.classList.remove('text-gray-500', 'hover:bg-gray-100');
        }
    });
}

document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', (e) => {
        e.preventDefault();
        navigateTo(e.target.dataset.view);
    });
});

function showLoginForm() {
    document.getElementById('register-form').classList.add('hidden');
    document.getElementById('login-form').classList.remove('hidden');
}

function showRegisterForm() {
    document.getElementById('login-form').classList.add('hidden');
    document.getElementById('register-form').classList.remove('hidden');
}

document.getElementById('show-register-link').addEventListener('click', (e) => { e.preventDefault(); showRegisterForm(); });
document.getElementById('show-login-link').addEventListener('click', (e) => { e.preventDefault(); showLoginForm(); });

function openUserModal() {
    document.getElementById('user-form').reset();
    document.getElementById('user-id').value = '';
    document.getElementById('modal-title').textContent = 'Agregar Nuevo Usuario';
    document.getElementById('user-modal').classList.remove('hidden');
}

async function openEditUserModal(userId) {
    try {
        const userRef = doc(db, getCollectionPath('users_data'), userId);
        const docSnap = await getDoc(userRef);
        if (docSnap.exists()) {
            const data = docSnap.data();
            document.getElementById('user-id').value = userId;
            document.getElementById('user-name').value = data.nombre;
            document.getElementById('user-email').value = data.email;
            document.getElementById('user-age').value = data.edad;
            document.getElementById('user-position').value = data.puesto;
            document.getElementById('modal-title').textContent = 'Editar Usuario';
            document.getElementById('user-modal').classList.remove('hidden');
        }
    } catch (error) {
        showAlert("Error", "No se pudo cargar la información del usuario.");
    }
}

function closeUserModal() {
    document.getElementById('user-modal').classList.add('hidden');
}

document.getElementById('add-user-button').addEventListener('click', openUserModal);
document.getElementById('cancel-user-modal').addEventListener('click', closeUserModal);

function showAlert(title, message) {
    document.getElementById('alert-title').textContent = title;
    document.getElementById('alert-message').textContent = message;
    document.getElementById('alert-modal').classList.remove('hidden');
}

document.getElementById('alert-ok-button').addEventListener('click', () => {
    document.getElementById('alert-modal').classList.add('hidden');
});

function showConfirm(title, message, onConfirm) {
    const confirmModal = document.getElementById('confirm-modal');
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-message').textContent = message;

    const okButton = document.getElementById('confirm-ok-button');
    const newOkButton = okButton.cloneNode(true);
    okButton.parentNode.replaceChild(newOkButton, okButton);
    
    const close = () => confirmModal.classList.add('hidden');

    newOkButton.addEventListener('click', () => {
        onConfirm();
        close();
    });

    document.getElementById('confirm-cancel-button').addEventListener('click', close, { once: true });
    
    confirmModal.classList.remove('hidden');
}

function getFirebaseErrorMessage(error) {
    switch (error.code) {
        case 'auth/user-not-found': return 'No se encontró ningún usuario con ese correo electrónico.';
        case 'auth/wrong-password': return 'La contraseña es incorrecta.';
        case 'auth/email-already-in-use': return 'Este correo electrónico ya está registrado.';
        case 'auth/weak-password': return 'La contraseña debe tener al menos 6 caracteres.';
        default: return 'Ocurrió un error inesperado. Por favor, inténtalo de nuevo.';
    }
}