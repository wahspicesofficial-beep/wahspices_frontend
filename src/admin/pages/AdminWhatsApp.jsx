// Admin → WhatsApp: chat inbox, automatic notifications, templates and setup (Meta WhatsApp Cloud API).
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bell, Bot, LayoutTemplate, MessagesSquare, Settings2 } from 'lucide-react';
import api from '@/services/api';
import { Badge, PageHeader, Tabs } from '@/admin/ui';
import { unwrap } from '@/admin/components/whatsapp/waUtils';
import WaInbox from '@/admin/components/whatsapp/WaInbox';
import WaNotifications from '@/admin/components/whatsapp/WaNotifications';
import WaAutoReply from '@/admin/components/whatsapp/WaAutoReply';
import WaTemplates from '@/admin/components/whatsapp/WaTemplates';
import WaSetup from '@/admin/components/whatsapp/WaSetup';

const TABS = ['inbox', 'auto-reply', 'notifications', 'templates', 'setup'];

export default function AdminWhatsApp() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.includes(params.get('tab')) ? params.get('tab') : 'inbox';
  const [status, setStatus] = useState(null);
  const [unread, setUnread] = useState(0);

  const loadStatus = useCallback(async () => {
    try { setStatus(unwrap(await api.get('/admin/whatsapp/status'))); }
    catch { setStatus({ configured: false, canManage: false, missing: [], enabled: false, webhookUrl: '' }); }
  }, []);
  useEffect(() => { loadStatus(); }, [loadStatus]);

  return (
    <div className="space-y-4">
      <PageHeader title="WhatsApp" description="Chat with customers and send automatic OTP, order, payment, delivery and invoice messages from your WhatsApp Business number."
        actions={status && (status.configured
          ? <Badge tone="success">{status.phone?.display_phone_number || 'Connected'}</Badge>
          : <Badge tone="danger">Not connected — see Setup</Badge>)} />
      <Tabs value={tab} onChange={(v) => setParams(v === 'inbox' ? {} : { tab: v })} items={[
        { value: 'inbox', label: 'Inbox', icon: MessagesSquare, count: unread || null },
        { value: 'auto-reply', label: 'Auto-reply', icon: Bot },
        { value: 'notifications', label: 'Automatic messages', icon: Bell },
        { value: 'templates', label: 'Templates', icon: LayoutTemplate },
        { value: 'setup', label: 'Setup', icon: Settings2 },
      ]} />
      {tab === 'inbox' && <WaInbox status={status} onUnread={setUnread} />}
      {tab === 'auto-reply' && <WaAutoReply />}
      {tab === 'notifications' && <WaNotifications />}
      {tab === 'templates' && <WaTemplates status={status} />}
      {tab === 'setup' && <WaSetup status={status} reload={loadStatus} />}
    </div>
  );
}
