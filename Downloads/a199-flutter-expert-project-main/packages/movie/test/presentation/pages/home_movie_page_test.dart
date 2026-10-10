import 'package:cached_network_image/cached_network_image.dart';
import 'package:ditonton/common/state_enum.dart';
import 'package:ditonton/domain/entities/movie.dart';
import 'package:ditonton/presentation/pages/about_page.dart';
import 'package:ditonton/presentation/pages/home_movie_page.dart';
import 'package:ditonton/presentation/pages/movie_detail_page.dart';
import 'package:ditonton/presentation/pages/popular_movies_page.dart';
import 'package:ditonton/presentation/pages/search_page.dart';
import 'package:ditonton/presentation/pages/top_rated_movies_page.dart';
import 'package:ditonton/presentation/pages/watchlist_movies_page.dart';
import 'package:ditonton/presentation/provider/movie_list_notifier.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mockito/annotations.dart';
import 'package:mockito/mockito.dart';
import 'package:provider/provider.dart';

import 'home_movie_page_test.mocks.dart';

const List<int> _kTransparentImage = <int>[
  0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
  0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4,
  0x89, 0x00, 0x00, 0x00, 0x0A, 0x49, 0x44, 0x41,
  0x54, 0x78, 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0D, 0x0A, 0x2D, 0xB4, 0x00,
  0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE,
  0x42, 0x60, 0x82,
];

class TestAssetBundle extends CachingAssetBundle {
  @override
  Future<ByteData> load(String key) async {
    // Manifest (wajib valid biar gak corrupted)
    if (key.contains('AssetManifest.bin')) {
      const codec = StandardMessageCodec();
      final data = codec.encodeMessage(<String, Object?>{})!;
      final u8 = data.buffer.asUint8List(data.offsetInBytes, data.lengthInBytes);
      return ByteData.sublistView(u8);
    }

    if (key.contains('AssetManifest.json')) {
      final u8 = Uint8List.fromList('{}'.codeUnits);
      return ByteData.sublistView(u8);
    }

    // FIX: kalau minta image circle-g.png, balikin PNG valid 1x1
    if (key == 'assets/circle-g.png' || key.endsWith('assets/circle-g.png')) {
      final u8 = Uint8List.fromList(_kTransparentImage);
      return ByteData.sublistView(u8);
    }

    // lainnya
    return ByteData(0);
  }
}

@GenerateMocks([MovieListNotifier])
void main() {
  late MockMovieListNotifier mockNotifier;

  Movie makeMovie({int id = 1}) => Movie(
        adult: false,
        backdropPath: '',
        genreIds: const [],
        id: id,
        originalTitle: '',
        overview: '',
        popularity: 1,
        posterPath: '',
        releaseDate: '',
        title: 'Movie $id',
        video: false,
        voteAverage: 1,
        voteCount: 1,
      );

  Widget makeTestableWidget() {
    return ChangeNotifierProvider<MovieListNotifier>.value(
      value: mockNotifier,
      child: DefaultAssetBundle(
        bundle: TestAssetBundle(),
        child: MaterialApp(
          home: const HomeMoviePage(),
          routes: {
            SearchPage.routeName: (_) => Scaffold(
                  appBar: AppBar(),
                  body: const Text('search_page'),
                ),
            PopularMoviesPage.routeName: (_) => Scaffold(
                  appBar: AppBar(),
                  body: const Text('popular_page'),
                ),
            TopRatedMoviesPage.routeName: (_) => Scaffold(
                  appBar: AppBar(),
                  body: const Text('top_rated_page'),
                ),
            WatchlistMoviesPage.routeName: (_) => Scaffold(
                  appBar: AppBar(),
                  body: const Text('watchlist_page'),
                ),
            AboutPage.routeName: (_) => Scaffold(
                  appBar: AppBar(),
                  body: const Text('about_page'),
                ),
            MovieDetailPage.routeName: (_) {
              final id = ModalRoute.of(_)!.settings.arguments;
              return Scaffold(
                appBar: AppBar(),
                body: Text('detail-$id'),
              );
            },
          },
        ),
      ),
    );
  }

  setUp(() {
    mockNotifier = MockMovieListNotifier();

    when(mockNotifier.nowPlayingState).thenReturn(RequestState.empty);
    when(mockNotifier.popularMoviesState).thenReturn(RequestState.empty);
    when(mockNotifier.topRatedMoviesState).thenReturn(RequestState.empty);

    when(mockNotifier.nowPlayingMovies).thenReturn(<Movie>[]);
    when(mockNotifier.popularMovies).thenReturn(<Movie>[]);
    when(mockNotifier.topRatedMovies).thenReturn(<Movie>[]);

    when(mockNotifier.message).thenReturn('');

    when(mockNotifier.fetchNowPlayingMovies()).thenAnswer((_) async {});
    when(mockNotifier.fetchPopularMovies()).thenAnswer((_) async {});
    when(mockNotifier.fetchTopRatedMovies()).thenAnswer((_) async {});
  });

  testWidgets('initState calls fetch methods', (tester) async {
    await tester.pumpWidget(makeTestableWidget());
    await tester.pump();

    verify(mockNotifier.fetchNowPlayingMovies()).called(1);
    verify(mockNotifier.fetchPopularMovies()).called(1);
    verify(mockNotifier.fetchTopRatedMovies()).called(1);
  });

  testWidgets('loading shows 3 progress indicators', (tester) async {
    when(mockNotifier.nowPlayingState).thenReturn(RequestState.loading);
    when(mockNotifier.popularMoviesState).thenReturn(RequestState.loading);
    when(mockNotifier.topRatedMoviesState).thenReturn(RequestState.loading);

    await tester.pumpWidget(makeTestableWidget());
    await tester.pump();

    expect(find.byType(CircularProgressIndicator), findsNWidgets(3));
  });

  testWidgets('tap poster navigates to detail', (tester) async {
    final movies = <Movie>[makeMovie(id: 1)];

    when(mockNotifier.nowPlayingState).thenReturn(RequestState.loaded);
    when(mockNotifier.popularMoviesState).thenReturn(RequestState.loaded);
    when(mockNotifier.topRatedMoviesState).thenReturn(RequestState.loaded);

    when(mockNotifier.nowPlayingMovies).thenReturn(movies);
    when(mockNotifier.popularMovies).thenReturn(movies);
    when(mockNotifier.topRatedMovies).thenReturn(movies);

    await tester.pumpWidget(makeTestableWidget());
    await tester.pump();

    final image = find.byType(CachedNetworkImage).first;
    final inkWell = find.ancestor(of: image, matching: find.byType(InkWell)).first;

    await tester.tap(inkWell);
    await tester.pumpAndSettle();

    expect(find.text('detail-1'), findsOneWidget);
  });

  testWidgets('error shows message', (tester) async {
    when(mockNotifier.nowPlayingState).thenReturn(RequestState.error);
    when(mockNotifier.popularMoviesState).thenReturn(RequestState.error);
    when(mockNotifier.topRatedMoviesState).thenReturn(RequestState.error);
    when(mockNotifier.message).thenReturn('Error message');

    await tester.pumpWidget(makeTestableWidget());
    await tester.pump();

    expect(find.text('Error message'), findsWidgets);
  });

  testWidgets('tap search icon navigates', (tester) async {
    await tester.pumpWidget(makeTestableWidget());
    await tester.pump();

    await tester.tap(find.byIcon(Icons.search));
    await tester.pumpAndSettle();

    expect(find.text('search_page'), findsOneWidget);
  });

  testWidgets('tap See More navigates popular and top rated', (tester) async {
    await tester.pumpWidget(makeTestableWidget());
    await tester.pump();

    final seeMore = find.text('See More');
    expect(seeMore, findsNWidgets(2));

    await tester.tap(seeMore.at(0)); // Popular
    await tester.pumpAndSettle();
    expect(find.text('popular_page'), findsOneWidget);

    await tester.pageBack();
    await tester.pumpAndSettle();

    await tester.tap(seeMore.at(1)); // Top Rated
    await tester.pumpAndSettle();
    expect(find.text('top_rated_page'), findsOneWidget);
  });

  testWidgets('drawer navigation works', (tester) async {
    await tester.pumpWidget(makeTestableWidget());
    await tester.pump();

    await tester.tap(find.byTooltip('Open navigation menu'));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Watchlist Movies'));
    await tester.pumpAndSettle();
    expect(find.text('watchlist_page'), findsOneWidget);

    await tester.pageBack();
    await tester.pumpAndSettle();

    await tester.tap(find.byTooltip('Open navigation menu'));
    await tester.pumpAndSettle();

    await tester.tap(find.text('About'));
    await tester.pumpAndSettle();
    expect(find.text('about_page'), findsOneWidget);
  });
}
