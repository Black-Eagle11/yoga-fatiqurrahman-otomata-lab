// test/presentation/widgets/season_list_test.dart
import 'dart:io';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:ditonton/domain/entities/season.dart';
import 'package:ditonton/presentation/widgets/season_list.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

Season makeSeason({
  int id = 1,
  int seasonNumber = 1,
  int? episodeCount = 10,
  String? airDate = '2020-01-01',
  String? name = 'Season 1',
  String? overview = 'Overview',
  String? posterPath = '/poster.jpg',
}) {
  return Season(
    airDate: airDate,
    episodeCount: episodeCount,
    id: id,
    name: name,
    overview: overview,
    posterPath: posterPath,
    seasonNumber: seasonNumber,
    episodes: null,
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

  group('SeasonList Widget Test', () {
    testWidgets('Jika seasons kosong -> return SizedBox.shrink()',
        (tester) async {
      await tester.pumpWidget(
        makeApp(const SeasonList(seasons: <Season>[])),
      );

      expect(find.text('Seasons'), findsNothing);
      expect(find.byType(ListView), findsNothing);
    });

    testWidgets('Menampilkan judul "Seasons" dan list ketika seasons ada',
        (tester) async {
      final seasons = <Season>[
        makeSeason(name: 'S1', overview: 'O1', posterPath: ''),
        makeSeason(name: 'S2', overview: 'O2', posterPath: ''),
      ];

      await tester.pumpWidget(makeApp(SeasonList(seasons: seasons)));

      expect(find.text('Seasons'), findsOneWidget);
      expect(find.byType(ListView), findsOneWidget);
      expect(find.byType(Card), findsNWidgets(2));

      expect(find.text('S1'), findsOneWidget);
      expect(find.text('O1'), findsOneWidget);
      expect(find.text('S2'), findsOneWidget);
      expect(find.text('O2'), findsOneWidget);
    });

    testWidgets('Fallback name/overview jadi "-" jika null atau kosong/spasi',
        (tester) async {
      final seasons = <Season>[
        makeSeason(name: null, overview: null, posterPath: ''),
        makeSeason(name: '   ', overview: '   ', posterPath: ''),
      ];

      await tester.pumpWidget(makeApp(SeasonList(seasons: seasons)));

      // 2 item => masing-masing name '-' + overview '-' => total 4
      expect(find.text('-'), findsNWidgets(4));
    });

    testWidgets('Meta text: Season X • Y eps • airDate (kalau ada)',
        (tester) async {
      final s1 = makeSeason(
        seasonNumber: 3,
        episodeCount: 8,
        airDate: '2021-09-09',
        posterPath: '',
      );

      final s2 = makeSeason(
        seasonNumber: 1,
        episodeCount: 10,
        airDate: '   ', // kosong -> harus gak ditampilin
        posterPath: '',
      );

      await tester.pumpWidget(
        makeApp(SeasonList(seasons: <Season>[s1, s2])),
      );

      expect(find.text('Season 3 • 8 eps • 2021-09-09'), findsOneWidget);
      expect(find.text('Season 1 • 10 eps'), findsOneWidget);
      expect(find.textContaining('Season 1 • 10 eps •'), findsNothing);
    });

    testWidgets('Poster kosong -> tampil Icon tv (fallback container)',
        (tester) async {
      final seasons = <Season>[
        makeSeason(posterPath: ''),
        makeSeason(posterPath: '   '),
        makeSeason(posterPath: null),
      ];

      await tester.pumpWidget(makeApp(SeasonList(seasons: seasons)));

      expect(find.byIcon(Icons.tv), findsNWidgets(3));
      expect(find.byType(CachedNetworkImage), findsNothing);
    });

    testWidgets(
        'Poster ada -> CachedNetworkImage tampil, placeholder & errorWidget bisa dipanggil manual',
        (tester) async {
      final seasons = <Season>[makeSeason(posterPath: '/ok.jpg')];

      await tester.pumpWidget(makeApp(SeasonList(seasons: seasons)));

      final imageFinder = find.byType(CachedNetworkImage);
      expect(imageFinder, findsOneWidget);

      // Karena CachedNetworkImage biasanya langsung render placeholder dulu,
      // indikator loading memang muncul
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
      final seasons = <Season>[makeSeason(posterPath: '')];

      await tester.pumpWidget(makeApp(SeasonList(seasons: seasons)));

      expect(find.byIcon(Icons.chevron_right), findsNothing);

      final inkWell = tester.widget<InkWell>(find.byType(InkWell).first);
      expect(inkWell.onTap, isNull);
    });

    testWidgets('Jika onTap ada -> ada chevron_right dan tap memanggil callback',
        (tester) async {
      final s1 = makeSeason(id: 99, name: 'S1', posterPath: '');
      Season? tapped;

      await tester.pumpWidget(
        makeApp(
          SeasonList(
            seasons: <Season>[s1],
            onTap: (season) => tapped = season,
          ),
        ),
      );

      expect(find.byIcon(Icons.chevron_right), findsOneWidget);

      await tester.tap(find.byType(InkWell).first);
      await tester.pump();

      expect(tapped, isNotNull);
      expect(tapped!.id, 99);
      expect(tapped!.name, 'S1');
    });
  });
}
