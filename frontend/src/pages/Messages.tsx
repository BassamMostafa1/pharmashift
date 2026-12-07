import React, { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { HubConnectionBuilder, HubConnection, LogLevel } from "@microsoft/signalr";
import { useSearchParams } from "react-router-dom";
import { messages, type ConversationDto, type MessageResponse } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/hooks/use-toast";
import { Loader2, MessageSquare, ChevronRight, Send, MapPin } from "lucide-react";

// Real-time chat page using SignalR for shift-related communication
const Messages = () => {
  // Application state for conversations and active chat window
  const [conversations, setConversations] = useState<ConversationDto[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [messageList, setMessageList] = useState<MessageResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [newMessage, setNewMessage] = useState("");
  const [sending, setSending] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();
  const { t } = useTranslation();
  const [connection, setConnection] = useState<HubConnection | null>(null);
  const [searchParams] = useSearchParams();
  const initialAppId = searchParams.get("appId");

  // Initialize conversations and establish SignalR WebSocket connection
  useEffect(() => {
    messages.getConversations()
      .then(setConversations)
      .catch((err) => toast({ variant: "destructive", title: "Error", description: (err as Error).message }))
      .finally(() => setLoading(false));

    // Configure SignalR hub connection with JWT authentication
    const newConnection = new HubConnectionBuilder()
      .withUrl("http://localhost:5000/hubs/chat", {
        accessTokenFactory: () => localStorage.getItem("pharmashift_token") || "",
      })
      .configureLogging(LogLevel.Information)
      .withAutomaticReconnect()
      .build();

    newConnection.start()
      .then(() => {
        setConnection(newConnection);
        // Listen for real-time messages from the server
        newConnection.on("ReceiveMessage", (msg: MessageResponse) => {
          setMessageList((prev) => {
            if (prev.some(m => m.messageId === msg.messageId)) return prev;
            return [...prev, msg];
          });
        });
      })
      .catch(e => console.error("SignalR Connection Error: ", e));

    if (initialAppId) {
      selectConversation(parseInt(initialAppId));
    }

    return () => {
      newConnection.stop();
    };
  }, []);

  // Fetch chat history and join the specific shift's real-time communication group
  const selectConversation = async (applicationId: number) => {
    setSelectedId(applicationId);
    setLoadingMessages(true);
    try {
      const conv = conversations.find((c) => c.applicationId === applicationId);
      if (conv) {
        setMessageList(conv.messages);
      } else {
        const msgs = await messages.getByApplication(applicationId);
        setMessageList(msgs);
      }
      
      // Leave previous group to optimize connection and prevent cross-talk
      if (connection && selectedId) {
        const oldConv = conversations.find((c) => c.applicationId === selectedId);
        if (oldConv?.shiftId) {
          await connection.invoke("LeaveShiftGroup", oldConv.shiftId);
        }
      }

      // Join the new Shift Group for real-time WebSocket updates
      const targetConv = conversations.find((c) => c.applicationId === applicationId);
      if (connection && targetConv?.shiftId) {
        await connection.invoke("JoinShiftGroup", targetConv.shiftId);
      }

      // Mark messages as read and clear unread count in UI
      await messages.markRead(applicationId);
      setConversations(prev => prev.map(c => 
        c.applicationId === applicationId ? { ...c, unreadCount: 0 } : c
      ));
    } catch (err) {
      toast({ variant: "destructive", title: "Error", description: (err as Error).message });
    } finally {
      setLoadingMessages(false);
    }
  };

  const scrollRef = React.useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messageList]);

  const handleSend = async () => {
    if (!newMessage.trim() || !selectedId) return;
    const conv = conversations.find(c => c.applicationId === selectedId);
    if (!conv) return;

    setSending(true);
    try {
      // Using the new requested payload format
      const msg = await messages.send({ 
        receiverId: conv.otherPartyUserId,
        shiftId: conv.shiftId,
        messageType: "Text", 
        content: newMessage 
      });
      setMessageList((prev) => {
        if (prev.some(m => m.messageId === msg.messageId)) return prev;
        return [...prev, msg];
      });
      setNewMessage("");
      scrollToBottom();
    } catch (err: any) {
      toast({ 
        variant: "destructive", 
        title: "Failed to send message", 
        description: err.message || "An unexpected error occurred." 
      });
    } finally {
      setSending(false);
    }
  };

  if (loading) return <div className="flex items-center justify-center py-12"><Loader2 className="animate-spin text-primary" size={32} /></div>;

  const selectedConv = conversations.find((c) => c.applicationId === selectedId);

  return (
    <div>
      <PageHeader title={t('messages.title')} description={t('messages.subtitle')} />

      <div className="grid md:grid-cols-3 gap-4 min-h-[500px]">
        <Card className="shadow-card md:col-span-1 flex flex-col">
          <CardContent className="p-0 flex-1 overflow-y-auto">
            {conversations.length === 0 ? (
              <div className="py-12 text-center text-muted-foreground">
                <MessageSquare className="mx-auto mb-3 text-muted-foreground/50" size={40} />
                <p>{t('messages.no_conversations')}</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {conversations.map((c) => (
                  <button
                    key={c.applicationId}
                    onClick={() => selectConversation(c.applicationId)}
                    className={`w-full text-left px-4 py-4 hover:bg-secondary transition-colors flex items-center justify-between border-l-4 ${selectedId === c.applicationId ? "bg-accent border-primary" : "border-transparent"}`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-foreground text-sm truncate">{c.otherPartyName}</p>
                        {c.unreadCount > 0 && <Badge variant="default" className="text-[10px] px-1.5 h-4 min-w-4 flex items-center justify-center">{c.unreadCount}</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground truncate mt-0.5">{c.shiftInfo}</p>
                      <Badge variant="outline" className="mt-2 text-[10px] py-0">{c.status}</Badge>
                    </div>
                    <ChevronRight size={16} className="text-muted-foreground shrink-0 rtl:rotate-180" />
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="shadow-card md:col-span-2 flex flex-col bg-card/50">
          <CardContent className="p-0 flex-1 flex flex-col relative h-[500px]">
            {!selectedId ? (
              <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                <MessageSquare size={48} className="mb-4 opacity-20" />
                <p>{t('messages.select_chat')}</p>
              </div>
            ) : loadingMessages ? (
              <div className="flex items-center justify-center h-full"><Loader2 className="animate-spin text-primary" size={24} /></div>
            ) : (
              <>
                {selectedConv && (
                  <div className="p-4 border-b border-border bg-card z-10 flex items-center justify-between">
                    <div>
                      <p className="font-bold text-foreground">{selectedConv.otherPartyName}</p>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{selectedConv.shiftInfo}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      {selectedConv.latitude && selectedConv.longitude && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 gap-1.5 text-xs border-primary/20 hover:border-primary/50"
                          onClick={() => window.open(`https://www.google.com/maps?q=${selectedConv.latitude},${selectedConv.longitude}`, "_blank")}
                        >
                          <MapPin size={14} className="text-primary" />
                          {t('messages.view_location')}
                        </Button>
                      )}
                      <Badge variant="secondary" className="text-[10px]">{selectedConv.status}</Badge>
                    </div>
                  </div>
                )}
                
                <div ref={scrollRef} className="space-y-4 p-4 overflow-y-auto flex-1 scroll-smooth">
                  {messageList.length === 0 ? (
                    <div className="flex items-center justify-center h-full text-xs text-muted-foreground italic">
                      {t('messages.no_messages')}
                    </div>
                  ) : (
                    messageList.map((m) => {
                      const isMine = m.senderUserId === user?.userId;
                      return (
                        <div key={m.messageId} className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
                          <div className={`max-w-[80%] flex flex-col ${isMine ? "items-end" : "items-start"}`}>
                            <div className={`rounded-2xl px-4 py-2 text-sm shadow-sm ${isMine ? "bg-primary text-primary-foreground rounded-tr-none" : "bg-card text-foreground border border-border rounded-tl-none"}`}>
                              {m.content && <p className="leading-relaxed">{m.content}</p>}
                              {m.imageUrl && <img src={m.imageUrl} alt="attachment" className="rounded-lg mt-2 max-w-full" />}
                            </div>
                            <span className="text-[10px] text-muted-foreground mt-1 px-1">
                              {m.sentAt} {isMine && m.isRead && `• ${t('messages.read')}`}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="p-4 border-t border-border bg-card">
                  {selectedConv?.status === "Cancelled" || selectedConv?.status === "Rejected" ? (
                    <div className="text-center p-3 text-sm text-muted-foreground bg-muted/30 rounded-lg border border-dashed border-border">
                      {t('messages.chat_closed')}
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <Input
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                        placeholder={t('messages.type_placeholder')}
                        onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
                        disabled={sending}
                        className="rounded-full px-4"
                      />
                      <Button 
                        size="icon" 
                        onClick={handleSend} 
                        disabled={sending || !newMessage.trim()}
                        className="rounded-full shrink-0"
                      >
                        {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                      </Button>
                    </div>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Messages;
