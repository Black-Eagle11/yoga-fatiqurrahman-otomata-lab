// test/presentation/pages/home_tv_page_test.dart
import 'dart:convert';

import 'package:ditonton/common/state_enum.dart';
import 'package:ditonton/domain/entities/movie.dart';
import 'package:ditonton/domain/entities/tv.dart';
import 'package:ditonton/presentation/pages/about_page.dart';
import 'package:ditonton/presentation/pages/home_movie_page.dart';
import 'package:ditonton/presentation/pages/home_tv_page.dart';
import 'package:ditonton/presentation/pages/popular_tv_page.dart';
import 'package:ditonton/presentation/pages/search_tv_page.dart';
import 'package:ditonton/presentation/pages/top_rated_tv_page.dart';
import 'package:ditonton/presentation/pages/tv_detail_page.dart';
import 'package:ditonton/presentation/pages/watchlist_tv_page.dart';
import 'package:ditonton/presentation/provider/movie_list_notifier.dart';
import 'package:ditonton/presentation/provider/tv_list_notifier.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mockito/annotations.dart';
import 'package:mockito/mockito.dart';
import 'package:provider/provider.dart';

import 'home_tv_page_test.mocks.dart';

/// AssetBundle buat test:
/// - handle AssetManifest.bin/json biar gak "Message corrupted"
/// - handle assets/circle-g.png pakai PNG valid biar gak "Invalid image data"
class TestAssetBundle extends CachingAssetBundle {
  static final Uint8List _kTransparentImage = base64Decode(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO5GZb8AAAAASUVORK5CYII=',
  );

  @override
  Future<ByteData> load(String key) async {
    if (key.contains('AssetManifest.bin')) {
      const codec = StandardMessageCodec();
      final bytes = codec.encodeMessage(<String, Object?>{})!;
      return ByteData.sublistView(bytes);
    }

    if (key.contains('AssetManifest.json')) {
      final u8 = Uint8List.fromList(utf8.encode('{}'));
      return ByteData.sublistView(u8);
    }

    if (key == 'assets/circle-g.png' || key.endsWith('/assets/circle-g.png')) {
      return ByteData.sublistView(_kTransparentImage);
    }

    return ByteData(0);
  }
}

@GenerateMocks([TvListNotifier, MovieListNotifier])
void main() {
  late MockTvListNotifier mockTvNotifier;
  late MockMovieListNotifier mockMovieNotifier;

  Tv makeTv({int id = 1, String? posterPath}) => Tv(
        backdropPath: '',
        firstAirDate: '',
        genreIds: const [],
        id: id,
        name: 'TV $id',
        originCountry: const [],
        originalLanguage: '',
        originalName: '',
        overview: 'overview',
        popularity: 1,
        posterPath: posterPath, // null / '' / 'abc.jpg'
        voteAverage: 1,
        voteCount: 1,
      );

  Widget makeTestableWidget() {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider<TvListNotifier>.value(value: mockTvNotifier),
        ChangeNotifierProvider<MovieListNotifier>.value(value: mockMovieNotifier),
      ],
      child: DefaultAssetBundle(
        bundle: TestAssetBundle(),
        child: MaterialApp(
          home: const HomeTvPage(),
          routes: {
            SearchTvPage.routeName: (_) =>
                Scaffold(appBar: AppBar(), body: const Text('search_tv_page')),
            PopularTvPage.routeName: (_) =>
                Scaffold(appBar: AppBar(), body: const Text('popular_tv_page')),
            TopRatedTvPage.routeName: (_) =>
                Scaffold(appBar: AppBar(), body: const Text('top_rated_tv_page')),
            WatchlistTvPage.routeName: (_) =>
                Scaffold(appBar: AppBar(), body: const Text('watchlist_tv_page')),
            AboutPage.routeName: (_) =>
                Scaffold(appBar: AppBar(), body: const Text('about_page')),

            // ✅ INI YANG TADI SALAH: harus jadi entry map
            TvDetailPage.routeName: (_) {
              final id = ModalRoute.of(_)!.settings.arguments;
              return Scaffold(appBar: AppBar(), body: Text('tv_detail-$id'));
            },
          },
        ),
      ),
    );
  }

  setUp(() {
    mockTvNotifier = MockTvListNotifier();
    mockMovieNotifier = MockMovieListNotifier();

    // ===== TV notifier (biar gak null) =====
    when(mockTvNotifier.onTheAirState).thenReturn(RequestState.empty);
    when(mockTvNotifier.popularTvState).thenReturn(RequestState.empty);
    when(mockTvNotifier.topRatedTvState).thenReturn(RequestState.empty);

    when(mockTvNotifier.onTheAirTv).thenReturn(<Tv>[]);
    when(mockTvNotifier.popularTv).thenReturn(<Tv>[]);
    when(mockTvNotifier.topRatedTv).thenReturn(<Tv>[]);

    when(mockTvNotifier.message).thenReturn('');

    when(mockTvNotifier.fetchOnTheAirTv()).thenAnswer((_) async {});
    when(mockTvNotifier.fetchPopularTv()).thenAnswer((_) async {});
    when(mockTvNotifier.fetchTopRatedTv()).thenAnswer((_) async {});

    // ===== Movie notifier (biar drawer "Movies" gak nge-crash) =====
    when(mockMovieNotifier.nowPlayingState).thenReturn(RequestState.empty);
    when(mockMovieNotifier.popularMoviesState).thenReturn(RequestState.empty);
    when(mockMovieNotifier.topRatedMoviesState).thenReturn(RequestState.empty);

    when(mockMovieNotifier.nowPlayingMovies).thenReturn(<Movie>[]);
    when(mockMovieNotifier.popularMovies).thenReturn(<Movie>[]);
    when(mockMovieNotifier.topRatedMovies).thenReturn(<Movie>[]);

    when(mockMovieNotifier.message).thenReturn('');

    when(mockMovieNotifier.fetchNowPlayingMovies()).thenAnswer((_) async {});
    when(mockMovieNotifier.fetchPopularMovies()).thenAnswer((_) async {});
    when(mockMovieNotifier.fetchTopRatedMovies()).thenAnswer((_) async {});
  });

  testWidgets('initState calls fetch methods (post frame)', (tester) async {
    await tester.pumpWidget(makeTestableWidget());
    await tester.pump(); // trigger postFrameCallback

    verify(mockTvNotifier.fetchOnTheAirTv()).called(1);
    verify(mockTvNotifier.fetchPopularTv()).called(1);
    verify(mockTvNotifier.fetchTopRatedTv()).called(1);
  });

  testWidgets('loading shows 3 CircularProgressIndicator', (tester) async {
    when(mockTvNotifier.onTheAirState).thenReturn(RequestState.loading);
    when(mockTvNotifier.popularTvState).thenReturn(RequestState.loading);
    when(mockTvNotifier.topRatedTvState).thenReturn(RequestState.loading);

    await tester.pumpWidget(makeTestableWidget());
    await tester.pump();

    expect(find.byType(CircularProgressIndicator), findsNWidgets(3));
  });

  testWidgets('loaded shows lists + tap item navigates to detail', (tester) async {
    final tvs = <Tv>[
      makeTv(id: 1, posterPath: null), // branch posterPath empty -> container icon
      makeTv(id: 2, posterPath: 'abc.jpg'), // branch CachedNetworkImage
    ];

    when(mockTvNotifier.onTheAirState).thenReturn(RequestState.loaded);
    when(mockTvNotifier.popularTvState).thenReturn(RequestState.loaded);
    when(mockTvNotifier.topRatedTvState).thenReturn(RequestState.loaded);

    when(mockTvNotifier.onTheAirTv).thenReturn(tvs);
    when(mockTvNotifier.popularTv).thenReturn(tvs);
    when(mockTvNotifier.topRatedTv).thenReturn(tvs);

    await tester.pumpWidget(makeTestableWidget());
    await tester.pump();

    expect(find.byType(ListView), findsNWidgets(3));

    // tap item di list pertama (bukan InkWell "See More")
    final firstList = find.byType(ListView).first;
    final itemInkWell = find.descendant(of: firstList, matching: find.byType(InkWell)).first;

    await tester.tap(itemInkWell);
    await tester.pumpAndSettle();

    expect(find.text('tv_detail-1'), findsOneWidget);
  });

  testWidgets('error shows message (3 sections)', (tester) async {
    when(mockTvNotifier.onTheAirState).thenReturn(RequestState.error);
    when(mockTvNotifier.popularTvState).thenReturn(RequestState.error);
    when(mockTvNotifier.topRatedTvState).thenReturn(RequestState.error);
    when(mockTvNotifier.message).thenReturn('Error message');

    await tester.pumpWidget(makeTestableWidget());
    await tester.pump();

    expect(find.text('Error message'), findsNWidgets(3));
  });

  testWidgets('tap search icon navigates to SearchTvPage', (tester) async {
    await tester.pumpWidget(makeTestableWidget());
    await tester.pump();

    await tester.tap(find.byIcon(Icons.search));
    await tester.pumpAndSettle();

    expect(find.text('search_tv_page'), findsOneWidget);
  });

  testWidgets('tap See More navigates to Popular & Top Rated pages', (tester) async {
    await tester.pumpWidget(makeTestableWidget());
    await tester.pump();

    final seeMore = find.text('See More');
    expect(seeMore, findsNWidgets(2));

    await tester.tap(seeMore.at(0)); // Popular
    await tester.pumpAndSettle();
    expect(find.text('popular_tv_page'), findsOneWidget);

    await tester.pageBack();
    await tester.pumpAndSettle();

    await tester.tap(seeMore.at(1)); // Top Rated
    await tester.pumpAndSettle();
    expect(find.text('top_rated_tv_page'), findsOneWidget);
  });

  testWidgets('drawer navigation works (Movies, Watchlist TV, About)', (tester) async {
    await tester.pumpWidget(makeTestableWidget());
    await tester.pump();

    // open drawer
    await tester.tap(find.byTooltip('Open navigation menu'));
    await tester.pumpAndSettle();

    // Movies -> pushReplacement ke HomeMoviePage
    await tester.tap(find.text('Movies'));
    await tester.pumpAndSettle();
    expect(find.byType(HomeMoviePage), findsOneWidget);

    // balik: pump ulang biar stabil
    await tester.pumpWidget(makeTestableWidget());
    await tester.pump();

    // Watchlist TV
    await tester.tap(find.byTooltip('Open navigation menu'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Watchlist TV'));
    await tester.pumpAndSettle();
    expect(find.text('watchlist_tv_page'), findsOneWidget);

    await tester.pageBack();
    await tester.pumpAndSettle();

    // About
    await tester.tap(find.byTooltip('Open navigation menu'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('About'));
    await tester.pumpAndSettle();
    expect(find.text('about_page'), findsOneWidget);
  });
}
