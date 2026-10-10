import 'dart:convert';

import 'package:ditonton/presentation/pages/about_page.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

class TestAssetBundle extends CachingAssetBundle {
  // 1x1 transparent PNG (valid)
  static final Uint8List kTransparentImage = Uint8List.fromList(<int>[
    0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
    0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
    0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
    0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4,
    0x89, 0x00, 0x00, 0x00, 0x0A, 0x49, 0x44, 0x41,
    0x54, 0x78, 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00,
    0x05, 0x00, 0x01, 0x0D, 0x0A, 0x2D, 0xB4, 0x00,
    0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE,
    0x42, 0x60, 0x82,
  ]);

  static const String _imgPath = 'assets/circle-g.png';
  static const StandardMessageCodec _codec = StandardMessageCodec();

  // ✅ untuk AssetManifest.json -> map<String, List<String>>
  static Map<String, dynamic> _manifestJsonMap() => <String, dynamic>{
        _imgPath: <String>[_imgPath],
      };

  // ✅ untuk AssetManifest.bin -> map<String, List<Map>>
  static Map<String, dynamic> _manifestBinMap() => <String, dynamic>{
        _imgPath: <Map<String, Object>>[
          <String, Object>{
            'asset': _imgPath,
            'dpr': 1.0, // penting: double
          }
        ],
      };

  static String _manifestJson() => json.encode(_manifestJsonMap());

  static ByteData _toByteDataFromString(String s) {
    final bytes = Uint8List.fromList(utf8.encode(s));
    return ByteData.view(bytes.buffer);
  }

  @override
  Future<ByteData> load(String key) async {
    if (key == 'AssetManifest.json') {
      return _toByteDataFromString(_manifestJson());
    }

    if (key == 'AssetManifest.bin') {
      final data = _codec.encodeMessage(_manifestBinMap());
      if (data == null) throw FlutterError('Failed to encode AssetManifest.bin');
      return data;
    }

    if (key == 'FontManifest.json') {
      return _toByteDataFromString('[]');
    }

    if (key == _imgPath) {
      return ByteData.view(kTransparentImage.buffer);
    }

    throw FlutterError('Asset not found: $key');
  }

  @override
  Future<String> loadString(String key, {bool cache = true}) async {
    if (key == 'AssetManifest.json') return _manifestJson();
    if (key == 'FontManifest.json') return '[]';
    return super.loadString(key, cache: cache);
  }
}

class TestNavigatorObserver extends NavigatorObserver {
  int popCount = 0;

  @override
  void didPop(Route<dynamic> route, Route<dynamic>? previousRoute) {
    popCount++;
    super.didPop(route, previousRoute);
  }
}

class HomePage extends StatelessWidget {
  const HomePage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Center(
        child: ElevatedButton(
          key: const Key('open_about'),
          onPressed: () {
            Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => const AboutPage()),
            );
          },
          child: const Text('Open About'),
        ),
      ),
    );
  }
}

Widget wrapApp(
  Widget child, {
  List<NavigatorObserver> observers = const <NavigatorObserver>[],
}) {
  return DefaultAssetBundle(
    bundle: TestAssetBundle(),
    child: MaterialApp(
      navigatorObservers: observers,
      home: child,
    ),
  );
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('AboutPage menampilkan semua widget utama', (tester) async {
    await tester.pumpWidget(wrapApp(const AboutPage()));
    await tester.pumpAndSettle();

    expect(find.byType(Scaffold), findsOneWidget);
    expect(find.byType(Stack), findsWidgets);

    expect(find.byType(SafeArea), findsOneWidget);
    expect(find.byIcon(Icons.arrow_back), findsOneWidget);

    expect(
      find.text(
        'Ditonton merupakan sebuah aplikasi katalog film yang dikembangkan oleh Dicoding Indonesia sebagai contoh proyek aplikasi untuk kelas Menjadi Flutter Developer Expert.',
      ),
      findsOneWidget,
    );

    final imageWidget = tester.widget<Image>(find.byType(Image));
    expect(imageWidget.width, 128);
    expect(imageWidget.image, isA<AssetImage>());
    expect((imageWidget.image as AssetImage).assetName, 'assets/circle-g.png');
  });

  testWidgets('Tombol back melakukan Navigator.pop', (tester) async {
    final obs = TestNavigatorObserver();

    await tester.pumpWidget(wrapApp(const HomePage(), observers: [obs]));
    await tester.tap(find.byKey(const Key('open_about')));
    await tester.pumpAndSettle();

    expect(find.byType(AboutPage), findsOneWidget);

    await tester.tap(find.byIcon(Icons.arrow_back));
    await tester.pumpAndSettle();

    expect(obs.popCount, 1);
    expect(find.byType(HomePage), findsOneWidget);
  });
}
