import React, { Component, StrictMode } from "react";
import ReactDOM from "react-dom/client";
import "./styles.css";

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || "Unknown startup error"
    };
  }

  componentDidCatch(error) {
    console.error("Hero Stationary crashed during render.", error);
  }

  handleReset = () => {
    try {
      localStorage.removeItem("hero-stationary-session");
    } catch {
      // Ignore storage failures and still reload.
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="login-shell">
        <div className="login-card">
          <p className="eyebrow">Hero Stationary</p>
          <h1>App recovery</h1>
          <p className="login-copy">The app hit a startup error. Reset saved local data and reload to continue.</p>
          <div className="banner error">{this.state.errorMessage}</div>
          <button type="button" onClick={this.handleReset}>Reset and reload</button>
        </div>
      </div>
    );
  }
}

function renderFatalError(error) {
  console.error("Hero Stationary failed to start.", error);

  const root = document.getElementById("root");
  if (!root) {
    return;
  }

  root.innerHTML = `
    <div class="login-shell">
      <div class="login-card">
        <p class="eyebrow">Hero Stationary</p>
        <h1>Startup error</h1>
        <p class="login-copy">The app could not finish loading.</p>
        <div class="banner error">${String(error?.message || error || "Unknown startup error")}</div>
      </div>
    </div>
  `;
}

async function startApp() {
  try {
    const { default: App } = await import("./App.jsx");

    ReactDOM.createRoot(document.getElementById("root")).render(
      <StrictMode>
        <AppErrorBoundary>
          <App />
        </AppErrorBoundary>
      </StrictMode>
    );
  } catch (error) {
    renderFatalError(error);
  }
}

window.addEventListener("error", (event) => {
  if (event.error) {
    renderFatalError(event.error);
  }
});

window.addEventListener("unhandledrejection", (event) => {
  renderFatalError(event.reason);
});

startApp();
