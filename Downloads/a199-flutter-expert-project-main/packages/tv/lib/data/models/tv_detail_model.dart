// lib/data/models/tv_detail_model.dart

import 'package:ditonton/data/models/genre_model.dart';
import 'package:ditonton/data/models/season_model.dart';
import 'package:ditonton/domain/entities/tv_detail.dart';
import 'package:equatable/equatable.dart';

class TvDetailResponse extends Equatable {
  const TvDetailResponse({
    required this.adult,
    required this.backdropPath,
    required this.genres,
    required this.homepage,
    required this.id,
    required this.inProduction,
    required this.languages,
    required this.name,
    required this.numberOfEpisodes,
    required this.numberOfSeasons,
    required this.originCountry,
    required this.originalLanguage,
    required this.originalName,
    required this.overview,
    required this.popularity,
    required this.posterPath,
    required this.firstAirDate,
    required this.lastAirDate,
    required this.status,
    required this.tagline,
    required this.type,
    required this.voteAverage,
    required this.voteCount,
    required this.episodeRunTime,
    required this.seasons,
  });

  final bool adult;
  final String? backdropPath;
  final List<GenreModel> genres;
  final String? homepage;
  final int id;

  // FIX: entity minta bool non-nullable
  final bool inProduction;

  final List<String> languages;

  final String name;
  final int numberOfEpisodes;
  final int numberOfSeasons;

  final List<String> originCountry;
  final String originalLanguage;
  final String originalName;

  final String overview;
  final double popularity;
  final String? posterPath;

  final String? firstAirDate;
  final String? lastAirDate;

  final String? status;
  final String? tagline;
  final String? type;

  final double voteAverage;
  final int voteCount;

  // TMDB: "episode_run_time": [60]
  final List<int> episodeRunTime;

  // FIX: entity minta seasons (required)
  final List<SeasonModel> seasons;

  factory TvDetailResponse.fromJson(Map<String, dynamic> json) =>
      TvDetailResponse(
        adult: (json['adult'] as bool?) ?? false,
        backdropPath: json['backdrop_path'] as String?,
        genres: List<GenreModel>.from(
          (json['genres'] as List<dynamic>? ?? [])
              .map((x) => GenreModel.fromJson(x as Map<String, dynamic>)),
        ),
        homepage: json['homepage'] as String?,
        id: (json['id'] as num?)?.toInt() ?? 0,

        // FIX: non-nullable -> default false
        inProduction: (json['in_production'] as bool?) ?? false,

        languages: List<String>.from(
          (json['languages'] as List<dynamic>? ?? []).map((x) => x.toString()),
        ),

        name: (json['name'] as String?) ?? '',
        numberOfEpisodes: (json['number_of_episodes'] as num?)?.toInt() ?? 0,
        numberOfSeasons: (json['number_of_seasons'] as num?)?.toInt() ?? 0,

        originCountry: List<String>.from(
          (json['origin_country'] as List<dynamic>? ?? [])
              .map((x) => x.toString()),
        ),
        originalLanguage: (json['original_language'] as String?) ?? '',
        originalName: (json['original_name'] as String?) ?? '',

        overview: (json['overview'] as String?) ?? '',
        popularity: (json['popularity'] as num?)?.toDouble() ?? 0.0,
        posterPath: json['poster_path'] as String?,

        firstAirDate: json['first_air_date'] as String?,
        // FIX: required di entity
        lastAirDate: json['last_air_date'] as String?,

        status: json['status'] as String?,
        tagline: json['tagline'] as String?,
        type: json['type'] as String?,

        voteAverage: (json['vote_average'] as num?)?.toDouble() ?? 0.0,
        voteCount: (json['vote_count'] as num?)?.toInt() ?? 0,

        episodeRunTime: List<int>.from(
          (json['episode_run_time'] as List<dynamic>? ?? [])
              .map((x) => (x as num).toInt()),
        ),

        // FIX: seasons required
        seasons: List<SeasonModel>.from(
          (json['seasons'] as List<dynamic>? ?? [])
              .map((x) => SeasonModel.fromJson(x as Map<String, dynamic>)),
        ),
      );

  Map<String, dynamic> toJson() => {
        'adult': adult,
        'backdrop_path': backdropPath,
        'genres': List<dynamic>.from(genres.map((x) => x.toJson())),
        'homepage': homepage,
        'id': id,
        'in_production': inProduction,
        'languages': List<dynamic>.from(languages.map((x) => x)),
        'name': name,
        'number_of_episodes': numberOfEpisodes,
        'number_of_seasons': numberOfSeasons,
        'origin_country': List<dynamic>.from(originCountry.map((x) => x)),
        'original_language': originalLanguage,
        'original_name': originalName,
        'overview': overview,
        'popularity': popularity,
        'poster_path': posterPath,
        'first_air_date': firstAirDate,
        'last_air_date': lastAirDate,
        'status': status,
        'tagline': tagline,
        'type': type,
        'vote_average': voteAverage,
        'vote_count': voteCount,
        'episode_run_time': List<dynamic>.from(episodeRunTime.map((x) => x)),
        'seasons': List<dynamic>.from(seasons.map((x) => x.toJson())),
      };

  TvDetail toEntity() {
    return TvDetail(
      adult: adult,
      backdropPath: backdropPath,
      genres: genres.map((g) => g.toEntity()).toList(),
      id: id,
      overview: overview,
      posterPath: posterPath,
      firstAirDate: firstAirDate,
      lastAirDate: lastAirDate,
      name: name,
      originalName: originalName,
      originalLanguage: originalLanguage,
      popularity: popularity,
      voteAverage: voteAverage,
      voteCount: voteCount,
      numberOfEpisodes: numberOfEpisodes,
      numberOfSeasons: numberOfSeasons,
      originCountry: originCountry,
      episodeRunTime: episodeRunTime,
      status: status,
      tagline: tagline,
      type: type,
      homepage: homepage,
      inProduction: inProduction,
      languages: languages,
      seasons: seasons.map((s) => s.toEntity()).toList(),
    );
  }

  @override
  List<Object?> get props => [
        adult,
        backdropPath,
        genres,
        homepage,
        id,
        inProduction,
        languages,
        name,
        numberOfEpisodes,
        numberOfSeasons,
        originCountry,
        originalLanguage,
        originalName,
        overview,
        popularity,
        posterPath,
        firstAirDate,
        lastAirDate,
        status,
        tagline,
        type,
        voteAverage,
        voteCount,
        episodeRunTime,
        seasons,
      ];
}
