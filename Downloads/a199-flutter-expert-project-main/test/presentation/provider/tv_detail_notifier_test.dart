// test/presentation/provider/tv_detail_notifier_test.dart
import 'package:dartz/dartz.dart';
import 'package:ditonton/common/failure.dart';
import 'package:ditonton/common/state_enum.dart';
import 'package:ditonton/domain/entities/genre.dart';
import 'package:ditonton/domain/entities/tv.dart';
import 'package:ditonton/domain/entities/tv_detail.dart';
import 'package:ditonton/domain/usecases/get_tv_detail.dart';
import 'package:ditonton/domain/usecases/get_tv_recommendations.dart';
import 'package:ditonton/domain/usecases/get_watchlist_tv_status.dart';
import 'package:ditonton/domain/usecases/remove_watchlist_tv.dart';
import 'package:ditonton/domain/usecases/save_watchlist_tv.dart';
import 'package:ditonton/presentation/provider/tv_detail_notifier.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mockito/annotations.dart';
import 'package:mockito/mockito.dart';

import 'tv_detail_notifier_test.mocks.dart';

@GenerateMocks([
  GetTvDetail,
  GetTvRecommendations,
  GetWatchListTvStatus,
  SaveWatchlistTv,
  RemoveWatchlistTv,
])
void main() {
  late TvDetailNotifier notifier;
  late MockGetTvDetail mockGetTvDetail;
  late MockGetTvRecommendations mockGetTvRecommendations;
  late MockGetWatchListTvStatus mockGetWatchListTvStatus;
  late MockSaveWatchlistTv mockSaveWatchlistTv;
  late MockRemoveWatchlistTv mockRemoveWatchlistTv;

  late int listenerCallCount;

  setUp(() {
    listenerCallCount = 0;

    mockGetTvDetail = MockGetTvDetail();
    mockGetTvRecommendations = MockGetTvRecommendations();
    mockGetWatchListTvStatus = MockGetWatchListTvStatus();
    mockSaveWatchlistTv = MockSaveWatchlistTv();
    mockRemoveWatchlistTv = MockRemoveWatchlistTv();

    notifier = TvDetailNotifier(
      getTvDetail: mockGetTvDetail,
      getTvRecommendations: mockGetTvRecommendations,
      getWatchListTvStatus: mockGetWatchListTvStatus,
      saveWatchlistTv: mockSaveWatchlistTv,
      removeWatchlistTv: mockRemoveWatchlistTv,
    )..addListener(() {
        listenerCallCount += 1;
      });
  });

  const tId = 1;

  const tTv = Tv(
    backdropPath: '/backdrop.jpg',
    firstAirDate: '2020-05-05',
    genreIds: <int>[1, 2],
    id: 1,
    name: 'Title',
    originCountry: <String>['US'],
    originalLanguage: 'en',
    originalName: 'Original Title',
    overview: 'Overview',
    popularity: 1.0,
    posterPath: '/poster.jpg',
    voteAverage: 8.0,
    voteCount: 10,
  );

  const tTvList = <Tv>[tTv];

  const tTvDetail = TvDetail(
    adult: false,
    backdropPath: '/path.jpg',
    episodeRunTime: <int>[60],
    firstAirDate: '2020-05-05',
    genres: <Genre>[],
    homepage: 'https://google.com',
    id: 1,
    inProduction: false,
    languages: <String>['en'],
    lastAirDate: '2020-06-06',
    name: 'Title',
    numberOfEpisodes: 10,
    numberOfSeasons: 1,
    originCountry: <String>['US'],
    originalLanguage: 'en',
    originalName: 'Original Title',
    overview: 'Overview',
    popularity: 1.0,
    posterPath: '/poster.jpg',
    seasons: [],
    status: 'Status',
    tagline: 'Tagline',
    type: 'Scripted',
    voteAverage: 1.0,
    voteCount: 1,
  );

  test('initial state should be empty', () {
    expect(notifier.tv, null);
    expect(notifier.tvState, RequestState.empty);
    expect(notifier.recommendationState, RequestState.empty);
    expect(notifier.tvRecommendations, <Tv>[]);
    expect(notifier.message, '');
    expect(notifier.isAddedToWatchlist, false);
    expect(notifier.watchlistMessage, '');
    expect(listenerCallCount, 0);
  });

  group('fetchTvDetail', () {
    test('should get data from usecase', () async {
      when(mockGetTvDetail.execute(tId))
          .thenAnswer((_) async => const Right(tTvDetail));
      when(mockGetTvRecommendations.execute(tId))
          .thenAnswer((_) async => const Right(tTvList));

      await notifier.fetchTvDetail(tId);

      verify(mockGetTvDetail.execute(tId)).called(1);
      verify(mockGetTvRecommendations.execute(tId)).called(1);
    });

    test('should change state to loading when called', () async {
      when(mockGetTvDetail.execute(tId))
          .thenAnswer((_) async => const Right(tTvDetail));
      when(mockGetTvRecommendations.execute(tId))
          .thenAnswer((_) async => const Right(tTvList));

      notifier.fetchTvDetail(tId);

      expect(notifier.tvState, RequestState.loading);
      expect(notifier.recommendationState, RequestState.empty);
      expect(listenerCallCount, 1);
    });

    test('should update tv detail + recommendations when success', () async {
      when(mockGetTvDetail.execute(tId))
          .thenAnswer((_) async => const Right(tTvDetail));
      when(mockGetTvRecommendations.execute(tId))
          .thenAnswer((_) async => const Right(tTvList));

      await notifier.fetchTvDetail(tId);

      expect(notifier.tvState, RequestState.loaded);
      expect(notifier.tv, tTvDetail);

      expect(notifier.recommendationState, RequestState.loaded);
      expect(notifier.tvRecommendations, tTvList);

      // notify sequence:
      // 1) tvState loading
      // 2) after detail success -> recommendationState loading
      // 3) after finishing fold -> tvState loaded + recommendationState final
      expect(listenerCallCount, 3);
    });

    test('should return error when detail is unsuccessful', () async {
      when(mockGetTvDetail.execute(tId)).thenAnswer(
        (_) async => const Left(ServerFailure('Server Failure')),
      );
      // recommendations tetap dipanggil di code kamu, jadi stub biar aman
      when(mockGetTvRecommendations.execute(tId))
          .thenAnswer((_) async => const Right(tTvList));

      await notifier.fetchTvDetail(tId);

      expect(notifier.tvState, RequestState.error);
      expect(notifier.message, 'Server Failure');
      expect(notifier.tv, null);
      expect(listenerCallCount, 2); // loading + error
    });

    test('should set recommendation error when recommendations unsuccessful', () async {
      when(mockGetTvDetail.execute(tId))
          .thenAnswer((_) async => const Right(tTvDetail));
      when(mockGetTvRecommendations.execute(tId)).thenAnswer(
        (_) async => const Left(ServerFailure('Server Failure')),
      );

      await notifier.fetchTvDetail(tId);

      expect(notifier.tvState, RequestState.loaded);
      expect(notifier.tv, tTvDetail);

      expect(notifier.recommendationState, RequestState.error);
      expect(notifier.message, 'Server Failure');
      expect(listenerCallCount, 3);
    });
  });

  group('watchlist', () {
    test('loadWatchlistStatus should update isAddedToWatchlist', () async {
      when(mockGetWatchListTvStatus.execute(tId)).thenAnswer((_) async => true);

      await notifier.loadWatchlistStatus(tId);

      verify(mockGetWatchListTvStatus.execute(tId)).called(1);
      expect(notifier.isAddedToWatchlist, true);
      expect(listenerCallCount, 1);
    });

    test('addWatchlist should save data, set message, then refresh status', () async {
      when(mockSaveWatchlistTv.execute(tTvDetail))
          .thenAnswer((_) async => const Right('Added to Watchlist'));
      when(mockGetWatchListTvStatus.execute(tTvDetail.id))
          .thenAnswer((_) async => true);

      await notifier.addWatchlist(tTvDetail);

      verify(mockSaveWatchlistTv.execute(tTvDetail)).called(1);
      verify(mockGetWatchListTvStatus.execute(tTvDetail.id)).called(1);

      expect(notifier.watchlistMessage, 'Added to Watchlist');
      expect(notifier.isAddedToWatchlist, true);
      expect(listenerCallCount, 1); // notify cuma dari loadWatchlistStatus
    });

    test('addWatchlist should return failure message when unsuccessful', () async {
      when(mockSaveWatchlistTv.execute(tTvDetail)).thenAnswer(
        (_) async => const Left(DatabaseFailure('Failed to add watchlist')),
      );
      when(mockGetWatchListTvStatus.execute(tTvDetail.id))
          .thenAnswer((_) async => false);

      await notifier.addWatchlist(tTvDetail);

      verify(mockSaveWatchlistTv.execute(tTvDetail)).called(1);
      verify(mockGetWatchListTvStatus.execute(tTvDetail.id)).called(1);

      expect(notifier.watchlistMessage, 'Failed to add watchlist');
      expect(notifier.isAddedToWatchlist, false);
      expect(listenerCallCount, 1);
    });

    test('removeFromWatchlist should remove data, set message, then refresh status',
        () async {
      when(mockRemoveWatchlistTv.execute(tTvDetail))
          .thenAnswer((_) async => const Right('Removed from Watchlist'));
      when(mockGetWatchListTvStatus.execute(tTvDetail.id))
          .thenAnswer((_) async => false);

      await notifier.removeFromWatchlist(tTvDetail);

      verify(mockRemoveWatchlistTv.execute(tTvDetail)).called(1);
      verify(mockGetWatchListTvStatus.execute(tTvDetail.id)).called(1);

      expect(notifier.watchlistMessage, 'Removed from Watchlist');
      expect(notifier.isAddedToWatchlist, false);
      expect(listenerCallCount, 1);
    });

    test('removeFromWatchlist should return failure message when unsuccessful',
        () async {
      when(mockRemoveWatchlistTv.execute(tTvDetail)).thenAnswer(
        (_) async => const Left(DatabaseFailure('Failed to remove watchlist')),
      );
      when(mockGetWatchListTvStatus.execute(tTvDetail.id))
          .thenAnswer((_) async => true);

      await notifier.removeFromWatchlist(tTvDetail);

      verify(mockRemoveWatchlistTv.execute(tTvDetail)).called(1);
      verify(mockGetWatchListTvStatus.execute(tTvDetail.id)).called(1);

      expect(notifier.watchlistMessage, 'Failed to remove watchlist');
      expect(notifier.isAddedToWatchlist, true);
      expect(listenerCallCount, 1);
    });
  });
}
