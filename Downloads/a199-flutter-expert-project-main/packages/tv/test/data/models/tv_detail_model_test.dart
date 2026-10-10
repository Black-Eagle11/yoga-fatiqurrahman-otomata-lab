import 'dart:convert';

import 'package:ditonton/data/models/episode_model.dart';
import 'package:ditonton/data/models/genre_model.dart';
import 'package:ditonton/data/models/season_model.dart';
import 'package:ditonton/data/models/tv_detail_model.dart';
import 'package:ditonton/domain/entities/episode.dart';
import 'package:ditonton/domain/entities/genre.dart';
import 'package:ditonton/domain/entities/season.dart';
import 'package:ditonton/domain/entities/tv_detail.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../json_reader.dart';

void main() {
  const tGenreModel = GenreModel(id: 1, name: 'Action');
  const tGenreEntity = Genre(id: 1, name: 'Action');

  const tEpisodeModel = EpisodeModel(
    id: 1000,
    name: 'Episode 1',
    overview: 'Episode Overview',
    stillPath: '/still.jpg',
    airDate: '2020-05-05',
    episodeNumber: 1,
    seasonNumber: 1,
    voteAverage: 8.0,
    voteCount: 100,
    productionCode: 'PC1',
    runtime: 60,
    showId: 1,
  );

  const tEpisodeEntity = Episode(
    id: 1000,
    name: 'Episode 1',
    overview: 'Episode Overview',
    stillPath: '/still.jpg',
    airDate: '2020-05-05',
    episodeNumber: 1,
    seasonNumber: 1,
    voteAverage: 8.0,
    voteCount: 100,
    productionCode: 'PC1',
    runtime: 60,
    showId: 1,
  );

  const tSeasonModel = SeasonModel(
    id: 100,
    name: 'Season 1',
    overview: 'Season Overview',
    posterPath: '/season.jpg',
    seasonNumber: 1,
    airDate: '2020-05-05',
    episodeCount: 10,
    episodes: <EpisodeModel>[tEpisodeModel],
  );

  const tSeasonEntity = Season(
    id: 100,
    name: 'Season 1',
    overview: 'Season Overview',
    posterPath: '/season.jpg',
    seasonNumber: 1,
    airDate: '2020-05-05',
    episodeCount: 10,
    episodes: <Episode>[tEpisodeEntity],
  );

  const tTvDetailModel = TvDetailResponse(
    adult: false,
    backdropPath: '/path.jpg',
    genres: <GenreModel>[tGenreModel],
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
    lastAirDate: '2020-05-06',
    status: 'Status',
    tagline: 'Tagline',
    type: 'Scripted',
    voteAverage: 8.0,
    voteCount: 10,
    episodeRunTime: <int>[60],
    seasons: <SeasonModel>[tSeasonModel],
  );

  const tTvDetailEntity = TvDetail(
    adult: false,
    backdropPath: '/path.jpg',
    episodeRunTime: <int>[60],
    firstAirDate: '2020-05-05',
    genres: <Genre>[tGenreEntity],
    homepage: 'https://google.com',
    id: 1,
    inProduction: false,
    languages: <String>['en'],
    lastAirDate: '2020-05-06',
    name: 'Title',
    numberOfEpisodes: 10,
    numberOfSeasons: 1,
    originCountry: <String>['US'],
    originalLanguage: 'en',
    originalName: 'Original Title',
    overview: 'Overview',
    popularity: 1.0,
    posterPath: '/poster.jpg',
    seasons: <Season>[tSeasonEntity],
    status: 'Status',
    tagline: 'Tagline',
    type: 'Scripted',
    voteAverage: 8.0,
    voteCount: 10,
  );

  group('TvDetailResponse Model', () {
    test('should be a subclass of TvDetail entity', () {
      final result = tTvDetailModel.toEntity();
      expect(result, tTvDetailEntity);
    });

    group('fromJson', () {
      test('should return a valid model from JSON map', () {
        const jsonMap = <String, dynamic>{
          'adult': false,
          'backdrop_path': '/path.jpg',
          'genres': [
            {'id': 1, 'name': 'Action'}
          ],
          'homepage': 'https://google.com',
          'id': 1,
          'in_production': false,
          'languages': ['en'],
          'name': 'Title',
          'number_of_episodes': 10,
          'number_of_seasons': 1,
          'origin_country': ['US'],
          'original_language': 'en',
          'original_name': 'Original Title',
          'overview': 'Overview',
          'popularity': 1.0,
          'poster_path': '/poster.jpg',
          'first_air_date': '2020-05-05',
          'last_air_date': '2020-05-06',
          'status': 'Status',
          'tagline': 'Tagline',
          'type': 'Scripted',
          'vote_average': 8.0,
          'vote_count': 10,
          'episode_run_time': [60],
          'seasons': [
            {
              'id': 100,
              'name': 'Season 1',
              'overview': 'Season Overview',
              'poster_path': '/season.jpg',
              'season_number': 1,
              'air_date': '2020-05-05',
              'episode_count': 10,
              'episodes': [
                {
                  'id': 1000,
                  'name': 'Episode 1',
                  'overview': 'Episode Overview',
                  'still_path': '/still.jpg',
                  'air_date': '2020-05-05',
                  'episode_number': 1,
                  'season_number': 1,
                  'vote_average': 8.0,
                  'vote_count': 100,
                  'production_code': 'PC1',
                  'runtime': 60,
                  'show_id': 1
                }
              ]
            }
          ],
        };

        final result = TvDetailResponse.fromJson(jsonMap);
        expect(result, tTvDetailModel);
      });

      test('should parse from dummy json file (tv_detail.json)', () {
        final Map<String, dynamic> jsonMap =
            json.decode(readJson('dummy_data/tv_detail.json'))
                as Map<String, dynamic>;

        final result = TvDetailResponse.fromJson(jsonMap);

        expect(result.id, 1);
        expect(result.name, 'Title');
        expect(result.genres, const <GenreModel>[GenreModel(id: 1, name: 'Action')]);
        expect(result.seasons, isNotEmpty);
        expect(result.seasons.first.id, 101);
        expect(result.seasons.first.episodes, isEmpty);
      });

      test('should handle num -> double (popularity & vote_average)', () {
        const jsonMap = <String, dynamic>{
          'id': 1,
          'popularity': 1, // int
          'vote_average': 8, // int
          'vote_count': 10,
          'episode_run_time': [60],
          'seasons': [],
        };

        final result = TvDetailResponse.fromJson(jsonMap);

        expect(result.popularity, 1.0);
        expect(result.voteAverage, 8.0);
      });

      test('should fill defaults when keys are missing', () {
        const jsonMap = <String, dynamic>{};

        final result = TvDetailResponse.fromJson(jsonMap);

        expect(result.adult, false);
        expect(result.id, 0);
        expect(result.inProduction, false);
        expect(result.languages, <String>[]);
        expect(result.genres, <GenreModel>[]);
        expect(result.seasons, <SeasonModel>[]);
        expect(result.episodeRunTime, <int>[]);
        expect(result.popularity, 0.0);
        expect(result.voteAverage, 0.0);
        expect(result.voteCount, 0);
      });
    });

    group('toJson', () {
      test('should return a JSON map containing proper data', () {
        final result = tTvDetailModel.toJson();

        const expected = <String, dynamic>{
          'adult': false,
          'backdrop_path': '/path.jpg',
          'genres': [
            {'id': 1, 'name': 'Action'}
          ],
          'homepage': 'https://google.com',
          'id': 1,
          'in_production': false,
          'languages': ['en'],
          'name': 'Title',
          'number_of_episodes': 10,
          'number_of_seasons': 1,
          'origin_country': ['US'],
          'original_language': 'en',
          'original_name': 'Original Title',
          'overview': 'Overview',
          'popularity': 1.0,
          'poster_path': '/poster.jpg',
          'first_air_date': '2020-05-05',
          'last_air_date': '2020-05-06',
          'status': 'Status',
          'tagline': 'Tagline',
          'type': 'Scripted',
          'vote_average': 8.0,
          'vote_count': 10,
          'episode_run_time': [60],
          'seasons': [
            {
              'id': 100,
              'name': 'Season 1',
              'overview': 'Season Overview',
              'poster_path': '/season.jpg',
              'season_number': 1,
              'air_date': '2020-05-05',
              'episode_count': 10,
              'episodes': [
                {
                  'id': 1000,
                  'name': 'Episode 1',
                  'overview': 'Episode Overview',
                  'still_path': '/still.jpg',
                  'air_date': '2020-05-05',
                  'episode_number': 1,
                  'season_number': 1,
                  'vote_average': 8.0,
                  'vote_count': 100,
                  'production_code': 'PC1',
                  'runtime': 60,
                  'show_id': 1
                }
              ]
            }
          ],
        };

        expect(result, expected);
      });
    });

    test('Equatable props should make two instances equal', () {
      const same = TvDetailResponse(
        adult: false,
        backdropPath: '/path.jpg',
        genres: <GenreModel>[GenreModel(id: 1, name: 'Action')],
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
        lastAirDate: '2020-05-06',
        status: 'Status',
        tagline: 'Tagline',
        type: 'Scripted',
        voteAverage: 8.0,
        voteCount: 10,
        episodeRunTime: <int>[60],
        seasons: <SeasonModel>[
          SeasonModel(
            id: 100,
            name: 'Season 1',
            overview: 'Season Overview',
            posterPath: '/season.jpg',
            seasonNumber: 1,
            airDate: '2020-05-05',
            episodeCount: 10,
            episodes: <EpisodeModel>[
              EpisodeModel(
                id: 1000,
                name: 'Episode 1',
                overview: 'Episode Overview',
                stillPath: '/still.jpg',
                airDate: '2020-05-05',
                episodeNumber: 1,
                seasonNumber: 1,
                voteAverage: 8.0,
                voteCount: 100,
                productionCode: 'PC1',
                runtime: 60,
                showId: 1,
              )
            ],
          )
        ],
      );

      expect(same, tTvDetailModel);
      expect(same.hashCode, tTvDetailModel.hashCode);
    });

    test('nullable fields should allow null + roundtrip json', () {
      const modelWithNulls = TvDetailResponse(
        adult: false,
        backdropPath: null,
        genres: <GenreModel>[],
        homepage: null,
        id: 2,
        inProduction: false,
        languages: <String>[],
        name: '',
        numberOfEpisodes: 0,
        numberOfSeasons: 0,
        originCountry: <String>[],
        originalLanguage: '',
        originalName: '',
        overview: '',
        popularity: 0.0,
        posterPath: null,
        firstAirDate: null,
        lastAirDate: null,
        status: null,
        tagline: null,
        type: null,
        voteAverage: 0.0,
        voteCount: 0,
        episodeRunTime: <int>[],
        seasons: <SeasonModel>[],
      );

      final jsonMap = modelWithNulls.toJson();
      expect(jsonMap['backdrop_path'], null);
      expect(jsonMap['homepage'], null);
      expect(jsonMap['poster_path'], null);
      expect(jsonMap['first_air_date'], null);
      expect(jsonMap['last_air_date'], null);

      final back = TvDetailResponse.fromJson(jsonMap);
      expect(back, modelWithNulls);
    });
  });
}
