import React from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected display error occurred.',
    };
  }

  componentDidCatch(error, info) {
    console.error('UI ErrorBoundary caught error:', error, info);
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onRecover?.();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="error-recovery-card" role="alert">
          <div className="error-recovery-head">
            <AlertCircle size={20} />
            <h2>{this.props.title || 'We couldn’t open this view.'}</h2>
          </div>
          <p className="error-recovery-body">
            Your current vanity selections are preserved. {this.props.hint || 'Try again or return to your design.'}
          </p>
          {this.state.errorMessage && (
            <p className="error-recovery-detail">{this.state.errorMessage}</p>
          )}
          <div className="error-recovery-actions">
            <button type="button" className="btn-primary-cta" onClick={this.handleRetry}>
              <RotateCcw size={15} />
              <span>Try again</span>
            </button>
            {this.props.secondaryAction && (
              <button
                type="button"
                className="btn-secondary-cta"
                onClick={() => {
                  this.setState({ hasError: false, errorMessage: '' });
                  this.props.secondaryAction.onClick?.();
                }}
              >
                <span>{this.props.secondaryAction.label}</span>
              </button>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
