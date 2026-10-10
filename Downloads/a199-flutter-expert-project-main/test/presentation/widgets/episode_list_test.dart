// test/presentation/widgets/episode_list_test.dart
import 'dart:io';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:ditonton/domain/entities/episode.dart';
import 'package:ditonton/presentation/widgets/episode_list.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

Episode makeEpisode({
  int id = 1,
  int episodeNumber = 1,
  int seasonNumber = 1,
  String? name = 'Episode 1',
  String? overview = 'Overview',
  String? airDate = '2020-01-01',
  int? runtime = 45,
  double? voteAverage = 7.25,
  int? voteCount = 10,
  String? stillPath = '/still.jpg',
  String? productionCode = 'PC',
  int? showId = 1,
}) {
  return Episode(
    airDate: airDate,
    episodeNumber: episodeNumber,
    id: id,
    name: name,
    overview: overview,
    productionCode: productionCode,
    runtime: runtime,
    seasonNumber: seasonNumber,
    showId: showId,
    stillPath: stillPath,
    voteAverage: voteAverage,
    voteCount: voteCount,
  );
}

/// Biar CachedNetworkImage gak beneran nge-hit network pas test
class _TestHttpOverrides extends HttpOverrides {
  @override
  HttpClient createHttpClient(SecurityContext? context) {
    return _FakeHttpClient();
  }
}

class _FakeHttpClient implements HttpClient {
  @override
  noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  setUpAll(() {
    HttpOverrides.global = _TestHttpOverrides();
  });

  tearDownAll(() {
    HttpOverrides.global = null;
  });

  Widget makeApp(Widget child) {
    return MaterialApp(
      home: Scaffold(body: SingleChildScrollView(child: child)),
    );
  }

  group('EpisodeList Widget Test', () {
    testWidgets('Jika episodes kosong -> return SizedBox.shrink()',
        (tester) async {
      await tester.pumpWidget(
        makeApp(const EpisodeList(episodes: <Episode>[])),
      );

      expect(find.text('Episodes'), findsNothing);
      expect(find.byType(ListView), findsNothing);
    });

    testWidgets('Menampilkan judul "Episodes" dan list ketika episodes ada',
        (tester) async {
      final episodes = <Episode>[
        makeEpisode(name: 'E1', overview: 'O1', stillPath: ''),
        makeEpisode(name: 'E2', overview: 'O2', stillPath: ''),
      ];

      await tester.pumpWidget(makeApp(EpisodeList(episodes: episodes)));

      expect(find.text('Episodes'), findsOneWidget);
      expect(find.byType(ListView), findsOneWidget);
      expect(find.byType(Card), findsNWidgets(2));

      expect(find.text('E1'), findsOneWidget);
      expect(find.text('O1'), findsOneWidget);
      expect(find.text('E2'), findsOneWidget);
      expect(find.text('O2'), findsOneWidget);
    });

    testWidgets('Fallback name/overview jadi "-" jika null atau kosong/spasi',
        (tester) async {
      final episodes = <Episode>[
        makeEpisode(name: null, overview: null, stillPath: ''),
        makeEpisode(name: '   ', overview: '   ', stillPath: ''),
      ];

      await tester.pumpWidget(makeApp(EpisodeList(episodes: episodes)));

      // 2 item => masing-masing name '-' + overview '-' => total 4
      expect(find.text('-'), findsNWidgets(4));
    });

    testWidgets('Meta text lengkap: E# • runtime • airDate • ⭐ voteAverage',
        (tester) async {
      final ep = makeEpisode(
        episodeNumber: 7,
        runtime: 50,
        airDate: '2021-09-09',
        voteAverage: 8.25, // -> 8.3
        stillPath: '',
      );

      await tester.pumpWidget(makeApp(EpisodeList(episodes: <Episode>[ep])));

      expect(find.text('E7 • 50m • 2021-09-09 • ⭐ 8.3'), findsOneWidget);
    });

    testWidgets('Meta text minimal: runtime null/0, airDate kosong, voteAverage null',
        (tester) async {
      final ep = makeEpisode(
        episodeNumber: 1,
        runtime: null,
        airDate: '   ',
        voteAverage: null,
        stillPath: '',
      );

      await tester.pumpWidget(makeApp(EpisodeList(episodes: <Episode>[ep])));

      expect(find.text('E1'), findsOneWidget);
      expect(find.textContaining('•'), findsNothing); // harus cuma "E1"
    });

    testWidgets('StillPath kosong -> tampil Icon movie (fallback container)',
        (tester) async {
      final episodes = <Episode>[
        makeEpisode(stillPath: ''),
        makeEpisode(stillPath: '   '),
        makeEpisode(stillPath: null),
      ];

      await tester.pumpWidget(makeApp(EpisodeList(episodes: episodes)));

      expect(find.byIcon(Icons.movie), findsNWidgets(3));
      expect(find.byType(CachedNetworkImage), findsNothing);
    });

    testWidgets(
        'StillPath ada -> CachedNetworkImage tampil, placeholder & errorWidget bisa dipanggil manual',
        (tester) async {
      final episodes = <Episode>[
        makeEpisode(stillPath: '/ok.jpg'),
      ];

      await tester.pumpWidget(makeApp(EpisodeList(episodes: episodes)));

      final imageFinder = find.byType(CachedNetworkImage);
      expect(imageFinder, findsOneWidget);

      // Biasanya placeholder kebentuk dulu
      expect(find.byType(CircularProgressIndicator), findsOneWidget);

      final CachedNetworkImage imageWidget = tester.widget(imageFinder);

      // manual panggil placeholder (coverage)
      final Widget placeholder =
          imageWidget.placeholder!(tester.element(imageFinder), 'url');
      expect(placeholder, isA<SizedBox>());

      // manual panggil errorWidget (coverage)
      final Widget err =
          imageWidget.errorWidget!(tester.element(imageFinder), 'url', Object());
      expect(err, isA<Container>());
    });

    testWidgets('Jika onTap null -> tidak ada chevron_right dan InkWell disabled',
        (tester) async {
      final episodes = <Episode>[makeEpisode(stillPath: '')];

      await tester.pumpWidget(makeApp(EpisodeList(episodes: episodes)));

      expect(find.byIcon(Icons.chevron_right), findsNothing);

      final inkWell = tester.widget<InkWell>(find.byType(InkWell).first);
      expect(inkWell.onTap, isNull);
    });

    testWidgets('Jika onTap ada -> ada chevron_right dan tap memanggil callback',
        (tester) async {
      final ep = makeEpisode(id: 99, name: 'EP 99', stillPath: '');
      Episode? tapped;

      await tester.pumpWidget(
        makeApp(
          EpisodeList(
            episodes: <Episode>[ep],
            onTap: (episode) => tapped = episode,
          ),
        ),
      );

      expect(find.byIcon(Icons.chevron_right), findsOneWidget);

      await tester.tap(find.byType(InkWell).first);
      await tester.pump();

      expect(tapped, isNotNull);
      expect(tapped!.id, 99);
      expect(tapped!.name, 'EP 99');
    });
  });
}
