import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/api/api_client.dart';
import '../../core/models/message.dart';
import 'compose_screen.dart';

class MessagesScreen extends StatefulWidget {
  const MessagesScreen({super.key});

  @override
  State<MessagesScreen> createState() => _MessagesScreenState();
}

class _MessagesScreenState extends State<MessagesScreen> {
  List<Message> _messages = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await context.read<ApiClient>().get('/api/messages');
      setState(() {
        _messages = (res.data['messages'] as List<dynamic>? ?? [])
            .map((j) => Message.fromJson(j as Map<String, dynamic>))
            .toList();
        _loading = false;
      });
    } catch (_) {
      setState(() {
        _error = 'Failed to load messages.';
        _loading = false;
      });
    }
  }

  Future<void> _markRead(Message msg) async {
    if (msg.isRead) return;
    await context.read<ApiClient>().patch('/api/messages/${msg.id}/read');
    await _load();
  }

  void _openMessage(BuildContext ctx, Message msg) {
    _markRead(msg);
    showModalBottomSheet(
      context: ctx,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (_) => DraggableScrollableSheet(
        expand: false,
        initialChildSize: 0.6,
        maxChildSize: 0.95,
        builder: (_, scroll) => SingleChildScrollView(
          controller: scroll,
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Center(
                child: Container(
                  width: 40,
                  height: 4,
                  margin: const EdgeInsets.only(bottom: 20),
                  decoration: BoxDecoration(
                    color: Colors.grey.shade300,
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
              ),
              Text(msg.subject,
                  style: const TextStyle(
                      fontSize: 18, fontWeight: FontWeight.bold)),
              const SizedBox(height: 4),
              Text('From: ${msg.fromName ?? 'Unknown'}',
                  style: const TextStyle(color: Colors.grey, fontSize: 13)),
              const Divider(height: 24),
              Text(msg.body, style: const TextStyle(height: 1.6)),
              const SizedBox(height: 20),
              if (msg.fromId != null)
                SizedBox(
                  width: double.infinity,
                  child: OutlinedButton.icon(
                    icon: const Icon(Icons.reply),
                    label: const Text('Reply'),
                    onPressed: () {
                      Navigator.pop(ctx);
                      Navigator.push(
                        context,
                        MaterialPageRoute(
                          builder: (_) => ComposeScreen(
                            prefilledName: msg.fromName ?? '',
                            prefilledEmail: '',
                            prefilledSubject: 'Re: ${msg.subject}',
                          ),
                        ),
                      );
                    },
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Center(child: CircularProgressIndicator());

    if (_error != null) {
      return Center(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          const Icon(Icons.error_outline, size: 48, color: Colors.grey),
          const SizedBox(height: 8),
          Text(_error!, style: const TextStyle(color: Colors.grey)),
          const SizedBox(height: 16),
          FilledButton(onPressed: _load, child: const Text('Retry')),
        ]),
      );
    }

    final unread = _messages.where((m) => !m.isRead).length;

    return Scaffold(
      body: RefreshIndicator(
        onRefresh: _load,
        child: _messages.isEmpty
            ? ListView(
                padding: const EdgeInsets.all(16),
                children: const [
                  SizedBox(height: 80),
                  Center(
                    child: Column(children: [
                      Icon(Icons.mail_outline, size: 64, color: Colors.grey),
                      SizedBox(height: 12),
                      Text('No messages yet.',
                          style: TextStyle(color: Colors.grey)),
                    ]),
                  ),
                ],
              )
            : Column(
                children: [
                  if (unread > 0)
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 16, vertical: 10),
                      color: Theme.of(context)
                          .colorScheme
                          .primaryContainer
                          .withOpacity(0.5),
                      child: Row(children: [
                        Icon(Icons.mark_as_unread,
                            size: 16,
                            color: Theme.of(context).colorScheme.primary),
                        const SizedBox(width: 8),
                        Text(
                          '$unread unread message${unread > 1 ? 's' : ''}',
                          style: TextStyle(
                              color: Theme.of(context).colorScheme.primary,
                              fontSize: 13),
                        ),
                      ]),
                    ),
                  Expanded(
                    child: ListView.builder(
                      itemCount: _messages.length,
                      itemBuilder: (ctx, i) {
                        final msg = _messages[i];
                        return ListTile(
                          leading: CircleAvatar(
                            backgroundColor: msg.isRead
                                ? Colors.grey.shade200
                                : Theme.of(context)
                                    .colorScheme
                                    .primaryContainer,
                            child: Text(
                              msg.fromName?.isNotEmpty == true
                                  ? msg.fromName![0].toUpperCase()
                                  : '?',
                              style: TextStyle(
                                fontWeight: FontWeight.bold,
                                color: msg.isRead
                                    ? Colors.grey
                                    : Theme.of(context)
                                        .colorScheme
                                        .onPrimaryContainer,
                              ),
                            ),
                          ),
                          title: Text(
                            msg.subject,
                            style: TextStyle(
                              fontWeight: msg.isRead
                                  ? FontWeight.normal
                                  : FontWeight.bold,
                            ),
                          ),
                          subtitle: Text(
                            'From: ${msg.fromName ?? 'Unknown'}',
                            style: const TextStyle(fontSize: 12),
                          ),
                          trailing: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Text(
                                msg.createdAt.length >= 10
                                    ? msg.createdAt.substring(0, 10)
                                    : msg.createdAt,
                                style: const TextStyle(
                                    fontSize: 11, color: Colors.grey),
                              ),
                              if (!msg.isRead)
                                Container(
                                  margin: const EdgeInsets.only(top: 4),
                                  width: 8,
                                  height: 8,
                                  decoration: BoxDecoration(
                                    color:
                                        Theme.of(context).colorScheme.primary,
                                    shape: BoxShape.circle,
                                  ),
                                ),
                            ],
                          ),
                          onTap: () => _openMessage(context, msg),
                        );
                      },
                    ),
                  ),
                ],
              ),
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: () async {
          final sent = await Navigator.push<bool>(
            context,
            MaterialPageRoute(builder: (_) => const ComposeScreen()),
          );
          if (sent == true) _load();
        },
        tooltip: 'Message a guardian',
        child: const Icon(Icons.edit),
      ),
    );
  }
}
