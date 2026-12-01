import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../api/api_error.dart';
import '../../l10n/l10n.dart';
import '../../services/session.dart';
import '../../widgets/language_switch.dart';
import 'otp_screen.dart';

/// Step 1 of sign-in: phone number (or email). A code is sent by SMS.
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _contact = TextEditingController();
  bool _busy = false;
  String? _error;

  Future<void> _send() async {
    final session = context.read<Session>();
    final value = _contact.text.trim();
    final isEmail = value.contains('@');
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final res = await session.api.requestOtp(
        phone: isEmail ? null : value,
        email: isEmail ? value : null,
        language: session.language,
      );
      if (!mounted) return;
      Navigator.push(context, MaterialPageRoute(builder: (_) => OtpScreen(contact: value, devCode: res['devCode'])));
    } on ApiError catch (e) {
      setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(actions: const [LanguageSwitch()]),
      body: SafeArea(
        child: ListView(padding: const EdgeInsets.all(24), children: [
          const Icon(Icons.shield, size: 64, color: Color(0xFF4F46E5)),
          const SizedBox(height: 16),
          Text(context.t('welcomeTitle'), textAlign: TextAlign.center, style: Theme.of(context).textTheme.headlineSmall),
          const SizedBox(height: 8),
          Text(context.t('welcomeBody'), textAlign: TextAlign.center),
          const SizedBox(height: 32),
          TextField(
            controller: _contact,
            keyboardType: TextInputType.phone,
            decoration: InputDecoration(labelText: context.t('phoneOrEmail'), hintText: '09…', border: const OutlineInputBorder()),
            onChanged: (_) => setState(() {}),
          ),
          if (_error != null) Padding(padding: const EdgeInsets.only(top: 8), child: Text(_error!, style: const TextStyle(color: Colors.red))),
          const SizedBox(height: 16),
          FilledButton(
            onPressed: _busy || _contact.text.trim().isEmpty ? null : _send,
            child: Text(context.t('sendCode')),
          ),
        ]),
      ),
    );
  }
}
