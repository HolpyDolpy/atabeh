'use client';

import { Component } from 'react';

const WHATSAPP_URL = 'https://wa.me/972599085646';

export default class RoomPreviewErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    this.props.onError?.(error);
  }

  retry = () => {
    this.setState({ hasError: false });
    this.props.onRetry?.();
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="room-preview-error" role="alert">
        <strong>تعذّرت معاينة الغرفة</strong>
        <span>حدث خطأ مؤقت. حاول مرة أخرى أو تواصل معنا عبر واتساب.</span>
        <div>
          <button type="button" onClick={this.retry}>إعادة المحاولة</button>
          <a href={WHATSAPP_URL} target="_blank" rel="noreferrer">واتساب</a>
        </div>
      </div>
    );
  }
}

