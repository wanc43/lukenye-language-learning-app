import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

const _supabaseUrl = String.fromEnvironment('SUPABASE_URL');
const _supabaseAnonKey = String.fromEnvironment('SUPABASE_ANON_KEY');

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();

  if (_supabaseUrl.isNotEmpty && _supabaseAnonKey.isNotEmpty) {
    await Supabase.initialize(
      url: _supabaseUrl,
      anonKey: _supabaseAnonKey,
    );
  }

  runApp(const BakenyeApp());
}

class BakenyeApp extends StatelessWidget {
  const BakenyeApp({super.key});

  @override
  Widget build(BuildContext context) {
    const navy = Color(0xFF142B45);
    const gold = Color(0xFFD6A84F);

    return MaterialApp(
      title: 'Bakenye',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        colorScheme: ColorScheme.fromSeed(
          seedColor: navy,
          primary: navy,
          secondary: gold,
          surface: const Color(0xFFF7F8FA),
        ),
        scaffoldBackgroundColor: const Color(0xFFF7F8FA),
        appBarTheme: const AppBarTheme(
          backgroundColor: Color(0xFFF7F8FA),
          foregroundColor: navy,
          elevation: 0,
          centerTitle: false,
        ),
      ),
      home: const BakenyeShell(),
    );
  }
}

class BakenyeShell extends StatefulWidget {
  const BakenyeShell({super.key});

  @override
  State<BakenyeShell> createState() => _BakenyeShellState();
}

class _BakenyeShellState extends State<BakenyeShell> {
  int _selectedIndex = 0;

  static const _pages = <Widget>[
    HomePage(),
    LearningPage(),
    HeritagePage(),
    ProfilePage(),
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text(
          'BAKENYE',
          style: TextStyle(fontWeight: FontWeight.w900, letterSpacing: 2),
        ),
        actions: [
          IconButton(
            tooltip: 'Notifications',
            onPressed: () => _showNotice(context, 'No new notifications.'),
            icon: const Icon(Icons.notifications_none_rounded),
          ),
        ],
      ),
      body: IndexedStack(index: _selectedIndex, children: _pages),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _selectedIndex,
        onDestinationSelected: (index) =>
            setState(() => _selectedIndex = index),
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.home_outlined),
            selectedIcon: Icon(Icons.home_rounded),
            label: 'Home',
          ),
          NavigationDestination(
            icon: Icon(Icons.school_outlined),
            selectedIcon: Icon(Icons.school_rounded),
            label: 'Learn',
          ),
          NavigationDestination(
            icon: Icon(Icons.account_balance_outlined),
            selectedIcon: Icon(Icons.account_balance_rounded),
            label: 'Heritage',
          ),
          NavigationDestination(
            icon: Icon(Icons.person_outline_rounded),
            selectedIcon: Icon(Icons.person_rounded),
            label: 'Profile',
          ),
        ],
      ),
    );
  }
}

class HomePage extends StatelessWidget {
  const HomePage({super.key});

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 12, 20, 28),
      children: [
        Container(
          padding: const EdgeInsets.all(22),
          decoration: BoxDecoration(
            color: const Color(0xFF142B45),
            borderRadius: BorderRadius.circular(24),
          ),
          child: const Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('OUR LANGUAGE. OUR HERITAGE.',
                  style: TextStyle(
                    color: Color(0xFFD6A84F),
                    fontSize: 11,
                    fontWeight: FontWeight.bold,
                    letterSpacing: 1.4,
                  )),
              SizedBox(height: 14),
              Text(
                'Keep the Bakenye story alive.',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 27,
                  height: 1.15,
                  fontWeight: FontWeight.bold,
                ),
              ),
              SizedBox(height: 10),
              Text(
                'Learn, connect and preserve our heritage.',
                style: TextStyle(color: Colors.white70, fontSize: 14),
              ),
            ],
          ),
        ),
        const SizedBox(height: 26),
        const _SectionHeading(title: 'Your learning journey'),
        const SizedBox(height: 12),
        const _FeatureCard(
          icon: Icons.menu_book_rounded,
          title: 'Lukenye learning',
          subtitle: 'Lessons and practice will appear here.',
          tag: 'COMING SOON',
        ),
        const SizedBox(height: 12),
        const _FeatureCard(
          icon: Icons.auto_stories_rounded,
          title: 'Bakenye heritage',
          subtitle: 'Explore history, traditions and community stories.',
          tag: 'EXPLORE',
        ),
        const SizedBox(height: 24),
        const _SectionHeading(title: 'A living archive'),
        const SizedBox(height: 8),
        const Text(
          'Official learning materials and cultural records will be '
          'published by approved Bakenye administrators.',
          style: TextStyle(color: Color(0xFF667085), height: 1.5),
        ),
      ],
    );
  }
}

class LearningPage extends StatelessWidget {
  const LearningPage({super.key});

  @override
  Widget build(BuildContext context) => const _PlaceholderPage(
        icon: Icons.school_rounded,
        title: 'Learn Lukenye',
        description:
            'The course catalogue will be connected to approved lessons. '
            'Authentic words, meanings and pronunciation will be supplied '
            'and reviewed before publication.',
      );
}

class HeritagePage extends StatelessWidget {
  const HeritagePage({super.key});

  @override
  Widget build(BuildContext context) => const _PlaceholderPage(
        icon: Icons.account_balance_rounded,
        title: 'Bakenye heritage',
        description:
            'A curated space for verified history, traditions, news and '
            'community knowledge.',
      );
}

class ProfilePage extends StatelessWidget {
  const ProfilePage({super.key});

  @override
  Widget build(BuildContext context) => const _PlaceholderPage(
        icon: Icons.person_rounded,
        title: 'Your profile',
        description:
            'Account registration, sign-in and learning progress will be '
            'added after the first app shell is verified.',
      );
}

class _PlaceholderPage extends StatelessWidget {
  const _PlaceholderPage({
    required this.icon,
    required this.title,
    required this.description,
  });

  final IconData icon;
  final String title;
  final String description;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(28),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 54, color: const Color(0xFF142B45)),
            const SizedBox(height: 18),
            Text(title,
                style:
                    const TextStyle(fontSize: 23, fontWeight: FontWeight.bold)),
            const SizedBox(height: 10),
            Text(
              description,
              textAlign: TextAlign.center,
              style: const TextStyle(color: Color(0xFF667085), height: 1.5),
            ),
          ],
        ),
      ),
    );
  }
}

class _SectionHeading extends StatelessWidget {
  const _SectionHeading({required this.title});

  final String title;

  @override
  Widget build(BuildContext context) => Text(
        title,
        style: const TextStyle(
          fontSize: 19,
          fontWeight: FontWeight.bold,
          color: Color(0xFF142B45),
        ),
      );
}

class _FeatureCard extends StatelessWidget {
  const _FeatureCard({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.tag,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final String tag;

  @override
  Widget build(BuildContext context) {
    return Card(
      elevation: 0,
      color: Colors.white,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(18),
        side: const BorderSide(color: Color(0xFFE8EBF0)),
      ),
      child: Padding(
        padding: const EdgeInsets.all(17),
        child: Row(
          children: [
            Container(
              width: 48,
              height: 48,
              decoration: BoxDecoration(
                color: const Color(0xFFF1F3F7),
                borderRadius: BorderRadius.circular(14),
              ),
              child: Icon(icon, color: const Color(0xFF142B45)),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title,
                      style: const TextStyle(fontWeight: FontWeight.bold)),
                  const SizedBox(height: 4),
                  Text(subtitle,
                      style: const TextStyle(
                          color: Color(0xFF667085), fontSize: 12)),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Text(tag,
                style: const TextStyle(
                  color: Color(0xFF8A6A2E),
                  fontSize: 9,
                  fontWeight: FontWeight.bold,
                  letterSpacing: .5,
                )),
          ],
        ),
      ),
    );
  }
}

void _showNotice(BuildContext context, String message) {
  ScaffoldMessenger.of(context).showSnackBar(
    SnackBar(content: Text(message)),
  );
}
