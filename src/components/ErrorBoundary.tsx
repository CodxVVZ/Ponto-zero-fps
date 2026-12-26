import React from 'react';

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  public state: State = { hasError: false };

  public static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div
          className="fixed inset-0 flex flex-col items-center justify-center p-6 text-center"
          style={{ backgroundColor: '#18212b', color: '#f7f3ea' }}
        >
          <h1 className="font-display font-extrabold text-3xl mb-2">Erro ao carregar 3D</h1>
          <p className="text-sm mb-5" style={{ color: '#a8b8c4' }}>
            Seu navegador pode estar com WebGL desativado ou sem memória gráfica disponível.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-6 py-2.5 rounded-md font-bold text-sm cursor-pointer"
            style={{ backgroundColor: '#e0642f', color: '#fffaf4' }}
          >
            Recarregar
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
