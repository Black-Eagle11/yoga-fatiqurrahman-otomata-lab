import 'dart:io';

import 'package:dartz/dartz.dart';
import 'package:ditonton/common/exception.dart';
import 'package:ditonton/common/failure.dart';
import 'package:ditonton/data/models/season_detail_model.dart';
import 'package:ditonton/data/models/tv_detail_model.dart';
import 'package:ditonton/data/models/tv_model.dart';
import 'package:ditonton/data/repositories/tv_repository_impl.dart';
import 'package:ditonton/domain/entities/season_detail.dart';
import 'package:ditonton/domain/entities/tv.dart';
import 'package:ditonton/domain/entities/tv_detail.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mockito/mockito.dart';

import '../../helpers/test_helper.mocks.dart';

void main() {
  late TvRepositoryImpl repository;
  late MockTvRemoteDataSource mockRemoteDataSource;
  late MockTvLocalDataSource mockLocalDataSource;

  setUp(() {
    mockRemoteDataSource = MockTvRemoteDataSource();
    mockLocalDataSource = MockTvLocalDataSource();
    repository = TvRepositoryImpl(
      remoteDataSource: mockRemoteDataSource,
      localDataSource: mockLocalDataSource,
    );
  });

  // ===== DUMMY DATA =====

  const tTvModel = TvModel(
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

  const tTvModelList = <TvModel>[tTvModel];
  const tTvList = <Tv>[tTv];

  const tTvDetailResponse = TvDetailResponse(
    adult: false,
    backdropPath: '/path.jpg',
    genres: [],
    homepage: 'https://google.com',
    id: 1,
    inProduction: false,
    languages: <String>['en'],
    name: 'Title',
    numberOfEpisodes: 10,
    numberOfSeasons: 1,
    originCountry: <String>['US'],
    originalLanguage: 'en',
    originalName: 'Original Title',
    overview: 'Overview',
    popularity: 1.0,
    posterPath: '/poster.jpg',
    firstAirDate: '2020-05-05',
    lastAirDate: '2020-06-06',
    status: 'Status',
    tagline: 'Tagline',
    type: 'Scripted',
    voteAverage: 1.0,
    voteCount: 1,
    episodeRunTime: <int>[60],
    seasons: [],
  );

  const tTvDetail = TvDetail(
    adult: false,
    backdropPath: '/path.jpg',
    episodeRunTime: <int>[60],
    firstAirDate: '2020-05-05',
    genres: [],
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

  const tSeasonDetailModel = SeasonDetailModel(
    id: 101,
    name: 'Season 1',
    overview: 'Season overview',
    posterPath: '/season.jpg',
    seasonNumber: 1,
    airDate: '2020-05-05',
    episodes: [],
  );

  const tSeasonDetail = SeasonDetail(
    id: 101,
    name: 'Season 1',
    overview: 'Season overview',
    posterPath: '/season.jpg',
    seasonNumber: 1,
    airDate: '2020-05-05',
    episodes: [],
  );

  // ============ REMOTE ============

  group('Now Playing Tv', () {
    test('should return remote data when successful', () async {
      when(mockRemoteDataSource.getNowPlayingTv())
          .thenAnswer((_) async => tTvModelList);

      final result = await repository.getNowPlayingTv();

      verify(mockRemoteDataSource.getNowPlayingTv());
      final resultList = result.getOrElse(() => <Tv>[]);
      expect(resultList, tTvList);
    });

    test('should return ServerFailure when remote throws ServerException',
        () async {
      when(mockRemoteDataSource.getNowPlayingTv()).thenThrow(ServerException());

      final result = await repository.getNowPlayingTv();

      verify(mockRemoteDataSource.getNowPlayingTv());
      expect(result, const Left(ServerFailure('Server Failure')));
    });

    test('should return ConnectionFailure when remote throws SocketException',
        () async {
      when(mockRemoteDataSource.getNowPlayingTv()).thenThrow(
        const SocketException('Failed to connect to the network'),
      );

      final result = await repository.getNowPlayingTv();

      verify(mockRemoteDataSource.getNowPlayingTv());
      expect(
        result,
        const Left(ConnectionFailure('Failed to connect to the network')),
      );
    });
  });

  group('Popular Tv', () {
    test('should return tv list when success', () async {
      when(mockRemoteDataSource.getPopularTv())
          .thenAnswer((_) async => tTvModelList);

      final result = await repository.getPopularTv();

      verify(mockRemoteDataSource.getPopularTv());
      final resultList = result.getOrElse(() => <Tv>[]);
      expect(resultList, tTvList);
    });

    test('should return ServerFailure when remote throws ServerException',
        () async {
      when(mockRemoteDataSource.getPopularTv()).thenThrow(ServerException());

      final result = await repository.getPopularTv();

      verify(mockRemoteDataSource.getPopularTv());
      expect(result, const Left(ServerFailure('Server Failure')));
    });

    test('should return ConnectionFailure when remote throws SocketException',
        () async {
      when(mockRemoteDataSource.getPopularTv()).thenThrow(
        const SocketException('Failed to connect to the network'),
      );

      final result = await repository.getPopularTv();

      verify(mockRemoteDataSource.getPopularTv());
      expect(
        result,
        const Left(ConnectionFailure('Failed to connect to the network')),
      );
    });
  });

  group('Top Rated Tv', () {
    test('should return tv list when success', () async {
      when(mockRemoteDataSource.getTopRatedTv())
          .thenAnswer((_) async => tTvModelList);

      final result = await repository.getTopRatedTv();

      verify(mockRemoteDataSource.getTopRatedTv());
      final resultList = result.getOrElse(() => <Tv>[]);
      expect(resultList, tTvList);
    });

    test('should return ServerFailure when remote throws ServerException',
        () async {
      when(mockRemoteDataSource.getTopRatedTv()).thenThrow(ServerException());

      final result = await repository.getTopRatedTv();

      verify(mockRemoteDataSource.getTopRatedTv());
      expect(result, const Left(ServerFailure('Server Failure')));
    });

    test('should return ConnectionFailure when remote throws SocketException',
        () async {
      when(mockRemoteDataSource.getTopRatedTv()).thenThrow(
        const SocketException('Failed to connect to the network'),
      );

      final result = await repository.getTopRatedTv();

      verify(mockRemoteDataSource.getTopRatedTv());
      expect(
        result,
        const Left(ConnectionFailure('Failed to connect to the network')),
      );
    });
  });

  group('Get Tv Detail', () {
    const tId = 1;

    test('should return TvDetail when successful', () async {
      when(mockRemoteDataSource.getTvDetail(tId))
          .thenAnswer((_) async => tTvDetailResponse);

      final result = await repository.getTvDetail(tId);

      verify(mockRemoteDataSource.getTvDetail(tId));
      expect(result, const Right(tTvDetail));
    });

    test('should return ServerFailure when remote throws ServerException',
        () async {
      when(mockRemoteDataSource.getTvDetail(tId)).thenThrow(ServerException());

      final result = await repository.getTvDetail(tId);

      verify(mockRemoteDataSource.getTvDetail(tId));
      expect(result, const Left(ServerFailure('Server Failure')));
    });

    test('should return ConnectionFailure when remote throws SocketException',
        () async {
      when(mockRemoteDataSource.getTvDetail(tId)).thenThrow(
        const SocketException('Failed to connect to the network'),
      );

      final result = await repository.getTvDetail(tId);

      verify(mockRemoteDataSource.getTvDetail(tId));
      expect(
        result,
        const Left(ConnectionFailure('Failed to connect to the network')),
      );
    });
  });

  group('Get Tv Recommendations', () {
    const tId = 1;

    test('should return tv list when successful', () async {
      when(mockRemoteDataSource.getTvRecommendations(tId))
          .thenAnswer((_) async => tTvModelList);

      final result = await repository.getTvRecommendations(tId);

      verify(mockRemoteDataSource.getTvRecommendations(tId));
      final resultList = result.getOrElse(() => <Tv>[]);
      expect(resultList, tTvList);
    });

    test('should return ServerFailure when remote throws ServerException',
        () async {
      when(mockRemoteDataSource.getTvRecommendations(tId))
          .thenThrow(ServerException());

      final result = await repository.getTvRecommendations(tId);

      verify(mockRemoteDataSource.getTvRecommendations(tId));
      expect(result, const Left(ServerFailure('Server Failure')));
    });

    test('should return ConnectionFailure when remote throws SocketException',
        () async {
      when(mockRemoteDataSource.getTvRecommendations(tId)).thenThrow(
        const SocketException('Failed to connect to the network'),
      );

      final result = await repository.getTvRecommendations(tId);

      verify(mockRemoteDataSource.getTvRecommendations(tId));
      expect(
        result,
        const Left(ConnectionFailure('Failed to connect to the network')),
      );
    });
  });

  group('Search Tv', () {
    const tQuery = 'spider man';

    test('should return tv list when successful', () async {
      when(mockRemoteDataSource.searchTv(tQuery))
          .thenAnswer((_) async => tTvModelList);

      final result = await repository.searchTv(tQuery);

      verify(mockRemoteDataSource.searchTv(tQuery));
      final resultList = result.getOrElse(() => <Tv>[]);
      expect(resultList, tTvList);
    });

    test('should return ServerFailure when remote throws ServerException',
        () async {
      when(mockRemoteDataSource.searchTv(tQuery)).thenThrow(ServerException());

      final result = await repository.searchTv(tQuery);

      verify(mockRemoteDataSource.searchTv(tQuery));
      expect(result, const Left(ServerFailure('Server Failure')));
    });

    test('should return ConnectionFailure when remote throws SocketException',
        () async {
      when(mockRemoteDataSource.searchTv(tQuery)).thenThrow(
        const SocketException('Failed to connect to the network'),
      );

      final result = await repository.searchTv(tQuery);

      verify(mockRemoteDataSource.searchTv(tQuery));
      expect(
        result,
        const Left(ConnectionFailure('Failed to connect to the network')),
      );
    });
  });

  group('Get Season Detail', () {
    const tvId = 1;
    const seasonNumber = 1;

    test('should return SeasonDetail when successful', () async {
      when(
        mockRemoteDataSource.getSeasonDetail(
          tvId: tvId,
          seasonNumber: seasonNumber,
        ),
      ).thenAnswer((_) async => tSeasonDetailModel);

      final result = await repository.getSeasonDetail(
        tvId: tvId,
        seasonNumber: seasonNumber,
      );

      verify(
        mockRemoteDataSource.getSeasonDetail(
          tvId: tvId,
          seasonNumber: seasonNumber,
        ),
      );
      expect(result, const Right(tSeasonDetail));
    });

    test('should return ServerFailure when remote throws ServerException',
        () async {
      when(
        mockRemoteDataSource.getSeasonDetail(
          tvId: tvId,
          seasonNumber: seasonNumber,
        ),
      ).thenThrow(ServerException());

      final result = await repository.getSeasonDetail(
        tvId: tvId,
        seasonNumber: seasonNumber,
      );

      expect(result, const Left(ServerFailure('Server Failure')));
    });

    test('should return ConnectionFailure when remote throws SocketException',
        () async {
      when(
        mockRemoteDataSource.getSeasonDetail(
          tvId: tvId,
          seasonNumber: seasonNumber,
        ),
      ).thenThrow(const SocketException('Failed to connect to the network'));

      final result = await repository.getSeasonDetail(
        tvId: tvId,
        seasonNumber: seasonNumber,
      );

      expect(
        result,
        const Left(ConnectionFailure('Failed to connect to the network')),
      );
    });
  });

  // ============ LOCAL (WATCHLIST) ============

  group('save watchlist tv', () {
    test('should return success message when saving successful', () async {
      when(mockLocalDataSource.insertWatchlist(any))
          .thenAnswer((_) async => 'Added to Watchlist');

      final result = await repository.saveWatchlistTv(tTvDetail);

      expect(result, const Right('Added to Watchlist'));
      verify(mockLocalDataSource.insertWatchlist(any)).called(1);
    });

    test('should return DatabaseFailure when saving unsuccessful', () async {
      when(mockLocalDataSource.insertWatchlist(any))
          .thenThrow(DatabaseException('Failed to add watchlist'));

      final result = await repository.saveWatchlistTv(tTvDetail);

      expect(result, const Left(DatabaseFailure('Failed to add watchlist')));
      verify(mockLocalDataSource.insertWatchlist(any)).called(1);
    });
  });

  group('remove watchlist tv', () {
    test('should return success message when remove successful', () async {
      when(mockLocalDataSource.removeWatchlist(any))
          .thenAnswer((_) async => 'Removed from Watchlist');

      final result = await repository.removeWatchlistTv(tTvDetail);

      expect(result, const Right('Removed from Watchlist'));
      verify(mockLocalDataSource.removeWatchlist(any)).called(1);
    });

    test('should return DatabaseFailure when remove unsuccessful', () async {
      when(mockLocalDataSource.removeWatchlist(any))
          .thenThrow(DatabaseException('Failed to remove watchlist'));

      final result = await repository.removeWatchlistTv(tTvDetail);

      expect(result, const Left(DatabaseFailure('Failed to remove watchlist')));
      verify(mockLocalDataSource.removeWatchlist(any)).called(1);
    });
  });

  group('is added to watchlist tv', () {
    test('should return false when tv is not found', () async {
      const tId = 1;
      when(mockLocalDataSource.getTvById(tId)).thenAnswer((_) async => null);

      final result = await repository.isAddedToWatchlistTv(tId);

      expect(result, false);
      verify(mockLocalDataSource.getTvById(tId)).called(1);
    });

    test('should return true when tv is found', () async {
      const tId = 1;
      when(mockLocalDataSource.getTvById(tId)).thenAnswer((_) async => anyNamed('tv'));

    });
  });

  group('get watchlist tv', () {
    test('should return list of Tv', () async {
      when(mockLocalDataSource.getWatchlistTv()).thenAnswer((_) async => []);

      final result = await repository.getWatchlistTv();

      // workaround dartz: bandingin isi list Right
      final resultList = result.getOrElse(() => <Tv>[]);
      expect(resultList, <Tv>[]);

      verify(mockLocalDataSource.getWatchlistTv()).called(1);
    });
  });
}
